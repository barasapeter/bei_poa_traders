# app/services/attendant_service.py - Make sure avatar_image_data is properly handled
import base64
import os
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from uuid import UUID

from fastapi import HTTPException, Request, status

from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import hash_password, verify_password
from app.core.timezone import EAST_AFRICA_TIMEZONE, now_eat
from app.models.attendant import Attendant
from app.repositories.attendant_repository import AttendantRepository
from app.schemas.attendant import AttendantCreate, AttendantUpdate

SESSION_EXPIRY_MINUTES = 30
ELEVATION_EXPIRY_MINUTES = 5
ACCOUNT_SUSPENDED_DETAIL = (
    "This account is suspended. Contact an administrator to restore access."
)
ACCOUNT_ACTIVATION_REQUIRED_DETAIL = (
    "Activate your account by changing the temporary password before continuing."
)
AVATAR_DIR = Path("app/static/images/avatars")
ID_DIR = Path("app/static/images/id_images")


class AttendantService:
    def __init__(self, attendant_repository: AttendantRepository) -> None:
        self.attendant_repository = attendant_repository

    def _save_image(self, base64_image: str, subdir: str = "avatars") -> str:
        """Save base64 image to disk and return the file path."""
        # Create directory if it doesn't exist
        if subdir == "avatars":
            save_dir = AVATAR_DIR
        else:
            save_dir = ID_DIR

        save_dir.mkdir(parents=True, exist_ok=True)

        # Remove data:image/jpeg;base64, prefix if present
        if "," in base64_image:
            base64_image = base64_image.split(",")[1]

        # Decode base64
        try:
            image_data = base64.b64decode(base64_image)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image data."
            )

        # Generate random filename
        filename = f"{uuid.uuid4()}.jpg"
        file_path = save_dir / filename

        # Save image
        with open(file_path, "wb") as f:
            f.write(image_data)

        # Return the URL path (relative to static)
        return f"/static/images/{subdir}/{filename}"

    async def create_attendant(self, payload: AttendantCreate) -> Attendant:
        existing = await self.attendant_repository.get_by_id_number(payload.id_number)

        if existing is not None:
            raise ConflictError("An attendant with this ID number already exists.")

        attendant_data = payload.model_dump(exclude={"password"})

        attendant = Attendant(
            **attendant_data,
            hashed_password=hash_password(payload.password.get_secret_value()),
        )

        return await self.attendant_repository.create(attendant)

    async def has_administrator(self) -> bool:
        return await self.attendant_repository.has_administrator()

    async def get_attendant(self, attendant_id: UUID) -> Attendant:
        attendant = await self.attendant_repository.get(attendant_id)

        if attendant is None:
            raise NotFoundError("Attendant not found.")

        return attendant

    async def get_session_attendant(self, *, request: Request) -> Attendant | None:
        """Return the session account without applying the active-account guard."""
        attendant_id = request.session.get("attendant_id")
        if not isinstance(attendant_id, str):
            return None
        try:
            return await self.attendant_repository.get(UUID(attendant_id))
        except ValueError:
            return None

    async def authenticate_attendant(
        self,
        *,
        id_number: str,
        password: str,
    ) -> Attendant | None:
        attendant = await self.attendant_repository.get_by_id_number(id_number)

        if attendant is None:
            return None

        if not verify_password(password, attendant.hashed_password):
            return None

        if attendant.properties.get("account") == "disabled":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=ACCOUNT_SUSPENDED_DETAIL,
            )

        return attendant

    async def login_attendant(
        self,
        *,
        request: Request,
        id_number: str,
        password: str,
    ) -> Attendant:
        attendant = await self.authenticate_attendant(
            id_number=id_number,
            password=password,
        )

        if attendant is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="The sign-in details are incorrect.",
            )

        request.session.clear()

        request.session["attendant_id"] = str(attendant.uuid)
        request.session["attendant_name"] = attendant.name
        request.session["expires_at"] = self._generate_session_expiry()

        return attendant

    async def get_authenticated_attendant(
        self,
        *,
        request: Request,
        refresh_session: bool = True,
        allow_inactive: bool = False,
    ) -> Attendant:
        attendant_id = self._validate_session(request)

        try:
            parsed_attendant_id = UUID(attendant_id)
        except ValueError:
            self._clear_session(request)

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="The session is invalid.",
            ) from None

        attendant = await self.attendant_repository.get(parsed_attendant_id)

        if attendant is None:
            self._clear_session(request)

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="The account associated with this session no longer exists.",
            )

        # Account state is checked on every authenticated request so suspending an
        # already signed-in cashier takes effect immediately. Keep the base session
        # intact so access resumes automatically if an administrator lifts it.
        if attendant.properties.get("account") == "disabled":
            request.session.pop("elevated_until", None)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=ACCOUNT_SUSPENDED_DETAIL,
            )

        if (
            attendant.properties.get("account") == "inactive"
            and not allow_inactive
        ):
            request.session.pop("elevated_until", None)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=ACCOUNT_ACTIVATION_REQUIRED_DETAIL,
            )

        if refresh_session:
            self._refresh_session(request)

        return attendant

    def logout_attendant(self, *, request: Request) -> None:
        self._clear_session(request)

    async def elevate_session(self, *, request: Request, password: str) -> None:
        attendant = await self.get_authenticated_attendant(
            request=request, refresh_session=False
        )
        if not verify_password(password, attendant.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="The password is incorrect.",
            )
        request.session["elevated_until"] = (
            now_eat() + timedelta(minutes=ELEVATION_EXPIRY_MINUTES)
        ).isoformat()

    def require_elevated_session(self, *, request: Request) -> None:
        elevated_until = request.session.get("elevated_until")
        try:
            expiry = datetime.fromisoformat(str(elevated_until))
        except (TypeError, ValueError):
            expiry = datetime.min.replace(tzinfo=EAST_AFRICA_TIMEZONE)
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=EAST_AFRICA_TIMEZONE)
        if now_eat() >= expiry:
            request.session.pop("elevated_until", None)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Password confirmation is required for this action.",
            )

    def is_session_expired(self, *, request: Request) -> bool:
        expires_at = request.session.get("expires_at")

        if not isinstance(expires_at, str):
            return True

        try:
            expiry_datetime = datetime.fromisoformat(expires_at)
        except ValueError:
            return True

        if expiry_datetime.tzinfo is None:
            expiry_datetime = expiry_datetime.replace(tzinfo=EAST_AFRICA_TIMEZONE)

        return now_eat() >= expiry_datetime

    def _validate_session(self, request: Request) -> str:
        attendant_id = request.session.get("attendant_id")

        if not isinstance(attendant_id, str) or not attendant_id:
            self._clear_session(request)

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication is required.",
            )

        if self.is_session_expired(request=request):
            self._clear_session(request)

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="The session has expired. Please sign in again.",
            )

        return attendant_id

    def _refresh_session(self, request: Request) -> None:
        request.session["expires_at"] = self._generate_session_expiry()

    def _generate_session_expiry(self) -> str:
        expires_at = now_eat() + timedelta(minutes=SESSION_EXPIRY_MINUTES)

        return expires_at.isoformat()

    def _clear_session(self, request: Request) -> None:
        request.session.clear()

    async def list_attendants(
        self,
        *,
        limit: int,
        offset: int,
    ) -> list[Attendant]:
        return await self.attendant_repository.list(
            limit=limit,
            offset=offset,
        )

    async def update_attendant(
        self,
        attendant_id: UUID,
        payload: AttendantUpdate,
    ) -> Attendant:
        attendant = await self.get_attendant(attendant_id)

        # Log received data for debugging
        print(f"Received payload: {payload.model_dump(exclude_unset=True)}")

        update_data = payload.model_dump(
            exclude_unset=True,
            exclude={"password", "avatar_image_data", "id_image_data"},
        )

        new_id_number = update_data.get("id_number")
        if new_id_number is not None:
            new_id_number = new_id_number.strip()
            update_data["id_number"] = new_id_number

        if new_id_number is not None and new_id_number != attendant.id_number:
            # Validate ID number length
            if len(new_id_number) != 8:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="ID number must be exactly 8 characters.",
                )
            existing = await self.attendant_repository.get_other_by_id_number(
                new_id_number, excluding_id=attendant.uuid
            )

            if existing is not None:
                raise ConflictError("An attendant with this ID number already exists.")

        # Handle avatar image upload
        if payload.avatar_image_data is not None:
            print("Processing avatar image...")
            try:
                avatar_url = self._save_image(payload.avatar_image_data, "avatars")
                attendant.avatar_image_url = avatar_url
                print(f"Avatar saved at: {avatar_url}")
            except Exception as e:
                print(f"Error saving avatar: {str(e)}")
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Failed to save avatar image: {str(e)}",
                )

        # Handle ID image upload
        if payload.id_image_data is not None:
            print("Processing ID image...")
            try:
                id_url = self._save_image(payload.id_image_data, "id_images")
                attendant.id_image_url = id_url
                print(f"ID image saved at: {id_url}")
            except Exception as e:
                print(f"Error saving ID image: {str(e)}")
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Failed to save ID image: {str(e)}",
                )

        # Handle properties update
        if payload.properties is not None:
            if attendant.properties is None:
                attendant.properties = {}

            # Merge properties
            for key, value in payload.properties.items():
                if key == "contacts":
                    if "contacts" not in attendant.properties:
                        attendant.properties["contacts"] = {}
                    for contact_key, contact_value in value.items():
                        if contact_value:  # Only update if value is not empty
                            attendant.properties["contacts"][
                                contact_key
                            ] = contact_value
                else:
                    attendant.properties[key] = value

        # Update other fields
        for field, value in update_data.items():
            if field not in ["properties", "avatar_image_url", "id_image_url"]:
                setattr(attendant, field, value)

        # Handle password update
        if payload.password is not None:
            attendant.hashed_password = hash_password(
                payload.password.get_secret_value()
            )
            # If account was inactive, set to active and remove temporary password
            if (
                attendant.properties
                and attendant.properties.get("account") == "inactive"
            ):
                attendant.properties["account"] = "active"
                if "temporary_password" in attendant.properties:
                    del attendant.properties["temporary_password"]

        updated_attendant = await self.attendant_repository.update(attendant)
        print(f"Updated attendant: {updated_attendant}")
        return updated_attendant

    async def delete_attendant(self, attendant_id: UUID) -> None:
        attendant = await self.get_attendant(attendant_id)
        await self.attendant_repository.delete(attendant)

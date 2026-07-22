from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException, Request, status

from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import hash_password, verify_password
from app.models.attendant import Attendant
from app.repositories.attendant_repository import AttendantRepository
from app.schemas.attendant import AttendantCreate, AttendantUpdate

SESSION_EXPIRY_MINUTES = 30


class AttendantService:
    def __init__(self, attendant_repository: AttendantRepository) -> None:
        self.attendant_repository = attendant_repository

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

    async def get_attendant(self, attendant_id: UUID) -> Attendant:
        attendant = await self.attendant_repository.get(attendant_id)

        if attendant is None:
            raise NotFoundError("Attendant not found.")

        return attendant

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

        if refresh_session:
            self._refresh_session(request)

        return attendant

    def logout_attendant(self, *, request: Request) -> None:
        self._clear_session(request)

    def is_session_expired(self, *, request: Request) -> bool:
        expires_at = request.session.get("expires_at")

        if not isinstance(expires_at, str):
            return True

        try:
            expiry_datetime = datetime.fromisoformat(expires_at)
        except ValueError:
            return True

        if expiry_datetime.tzinfo is None:
            expiry_datetime = expiry_datetime.replace(tzinfo=UTC)

        return datetime.now(UTC) >= expiry_datetime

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
        expires_at = datetime.now(UTC) + timedelta(minutes=SESSION_EXPIRY_MINUTES)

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

        update_data = payload.model_dump(
            exclude_unset=True,
            exclude={"password"},
        )

        new_id_number = update_data.get("id_number")

        if new_id_number is not None and new_id_number != attendant.id_number:
            existing = await self.attendant_repository.get_by_id_number(new_id_number)

            if existing is not None:
                raise ConflictError("An attendant with this ID number already exists.")

        for field, value in update_data.items():
            setattr(attendant, field, value)

        if payload.password is not None:
            attendant.hashed_password = hash_password(
                payload.password.get_secret_value()
            )

        return await self.attendant_repository.update(attendant)

    async def delete_attendant(self, attendant_id: UUID) -> None:
        attendant = await self.get_attendant(attendant_id)
        await self.attendant_repository.delete(attendant)

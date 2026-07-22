from uuid import UUID

from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import hash_password
from app.models.attendant import Attendant
from app.repositories.attendant_repository import AttendantRepository
from app.schemas.attendant import AttendantCreate, AttendantUpdate
from app.core.security import verify_password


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
        id_number: str,
        password: str,
    ) -> Attendant | None:
        attendant = await self.attendant_repository.get_by_id_number(id_number)

        if attendant is None:
            return None

        if not verify_password(password, attendant.hashed_password):
            return None

        return attendant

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

        if (
            "id_number" in update_data
            and update_data["id_number"] != attendant.id_number
            and await self.attendant_repository.get_by_id_number(
                update_data["id_number"]
            )
            is not None
        ):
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

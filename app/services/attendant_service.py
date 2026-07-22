from uuid import UUID

from app.core.exceptions import ConflictError, NotFoundError
from app.models.attendant import Attendant
from app.repositories.attendant_repository import AttendantRepository
from app.schemas.attendant import AttendantCreate, AttendantUpdate


class AttendantService:
    def __init__(self, attendant_repository: AttendantRepository) -> None:
        self.attendant_repository = attendant_repository

    async def create_attendant(self, payload: AttendantCreate) -> Attendant:
        existing = await self.attendant_repository.get_by_id_number(payload.id_number)
        if existing is not None:
            raise ConflictError("An attendant with this ID number already exists.")
        return await self.attendant_repository.create(Attendant(**payload.model_dump()))

    async def get_attendant(self, attendant_id: UUID) -> Attendant:
        attendant = await self.attendant_repository.get(attendant_id)
        if attendant is None:
            raise NotFoundError("Attendant not found.")
        return attendant

    async def list_attendants(self, *, limit: int, offset: int) -> list[Attendant]:
        return await self.attendant_repository.list(limit=limit, offset=offset)

    async def update_attendant(
        self, attendant_id: UUID, payload: AttendantUpdate
    ) -> Attendant:
        attendant = await self.get_attendant(attendant_id)
        update_data = payload.model_dump(exclude_unset=True)
        if (
            "id_number" in update_data
            and update_data["id_number"] != attendant.id_number
            and await self.attendant_repository.get_by_id_number(update_data["id_number"])
            is not None
        ):
            raise ConflictError("An attendant with this ID number already exists.")
        for field, value in update_data.items():
            setattr(attendant, field, value)
        return await self.attendant_repository.update(attendant)

    async def delete_attendant(self, attendant_id: UUID) -> None:
        attendant = await self.get_attendant(attendant_id)
        await self.attendant_repository.delete(attendant)

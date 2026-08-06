from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.attendant import Attendant, AttendantRole


class AttendantRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, attendant: Attendant) -> Attendant:
        self.session.add(attendant)
        await self.session.commit()
        await self.session.refresh(attendant)
        return attendant

    async def get(self, attendant_id: UUID) -> Attendant | None:
        return await self.session.get(Attendant, attendant_id)

    async def get_by_id_number(self, id_number: str) -> Attendant | None:
        result = await self.session.execute(
            select(Attendant).where(Attendant.id_number == id_number, ~Attendant.properties.has_key("deleted_at"))  # noqa: E711
        )
        return result.scalar_one_or_none()

    async def get_other_by_id_number(
        self, id_number: str, *, excluding_id: UUID
    ) -> Attendant | None:
        result = await self.session.execute(
            select(Attendant).where(
                Attendant.id_number == id_number,
                Attendant.uuid != excluding_id,
                ~Attendant.properties.has_key("deleted_at"),  # noqa: E711
            )
        )
        return result.scalar_one_or_none()

    async def has_administrator(self) -> bool:
        result = await self.session.execute(
            select(Attendant.uuid)
            .where(Attendant.role == AttendantRole.ADMIN)
            .limit(1)
        )
        return result.scalar_one_or_none() is not None

    async def list(self, *, limit: int, offset: int) -> list[Attendant]:
        result = await self.session.execute(
            select(Attendant)
            .order_by(Attendant.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars())

    async def list_cashiers_by_owner(
        self,
        owner_id: UUID,
        *,
        limit: int = 100,
        offset: int = 0,
        account_status: str | None = None,
    ) -> list[Attendant]:
        statement = (
            select(Attendant)
            .where(
                Attendant.role == AttendantRole.CASHIER,
                Attendant.properties["created_by"].astext == str(owner_id),
                ~Attendant.properties.has_key("deleted_at"),  # noqa: E711
            )
        )
        if account_status:
            statement = statement.where(
                Attendant.properties["account"].astext == account_status
            )
        result = await self.session.execute(
            statement.order_by(Attendant.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars())

    async def update(self, attendant: Attendant) -> Attendant:
        await self.session.commit()
        await self.session.refresh(attendant)
        return attendant

    async def delete(self, attendant: Attendant) -> None:
        await self.session.commit()

    async def get_deleted(self, attendant_id: UUID) -> Attendant | None:
        result = await self.session.execute(select(Attendant).where(
            Attendant.uuid == attendant_id, Attendant.properties.has_key("deleted_at")  # noqa: E711
        ))
        return result.scalar_one_or_none()

    async def list_deleted_cashiers_by_owner(self, owner_id: UUID) -> list[Attendant]:
        result = await self.session.execute(select(Attendant).where(
            Attendant.role == AttendantRole.CASHIER,
            Attendant.properties["created_by"].astext == str(owner_id),
            Attendant.properties.has_key("deleted_at"),  # noqa: E711
        ).order_by(Attendant.updated_at.desc()))
        return list(result.scalars())

    async def list_deleted_cashiers(self) -> list[Attendant]:
        result = await self.session.execute(select(Attendant).where(
            Attendant.role == AttendantRole.CASHIER,
            Attendant.properties.has_key("deleted_at"),  # noqa: E711
        ).order_by(Attendant.updated_at.desc()))
        return list(result.scalars())

    async def permanently_delete(self, attendant: Attendant) -> None:
        await self.session.delete(attendant)
        await self.session.commit()

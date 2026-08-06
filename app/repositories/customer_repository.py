from __future__ import annotations

from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.customer import Customer


class CustomerRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, customer: Customer) -> Customer:
        self.session.add(customer)
        await self.session.commit()
        await self.session.refresh(customer)
        return customer

    async def get(self, customer_id: UUID) -> Customer | None:
        result = await self.session.execute(select(Customer).where(
            Customer.uuid == customer_id, ~Customer.properties.has_key("deleted_at")  # noqa: E711
        ))
        return result.scalar_one_or_none()

    async def get_by_id_number(
        self, *, business_id: UUID, id_number: str
    ) -> Customer | None:
        result = await self.session.execute(
            select(Customer).where(
                Customer.business_id == business_id,
                Customer.id_number == id_number,
                ~Customer.properties.has_key("deleted_at"),  # noqa: E711
            )
        )
        return result.scalar_one_or_none()

    async def list(
        self,
        *,
        business_ids: list[UUID],
        limit: int,
        offset: int,
        search: str | None = None,
    ) -> list[Customer]:
        statement = select(Customer).where(
            Customer.business_id.in_(business_ids), ~Customer.properties.has_key("deleted_at")  # noqa: E711
        )
        if search:
            term = f"%{search.strip()}%"
            statement = statement.where(
                or_(
                    Customer.name.ilike(term),
                    Customer.id_number.ilike(term),
                    Customer.business_name.ilike(term),
                    Customer.location.ilike(term),
                )
            )
        result = await self.session.execute(
            statement.order_by(Customer.created_at.desc()).limit(limit).offset(offset)
        )
        return list(result.scalars())

    async def update(self, customer: Customer) -> Customer:
        await self.session.commit()
        await self.session.refresh(customer)
        return customer

    async def delete(self, customer: Customer) -> None:
        await self.session.commit()

    async def get_deleted(self, customer_id: UUID) -> Customer | None:
        result = await self.session.execute(select(Customer).where(
            Customer.uuid == customer_id, Customer.properties.has_key("deleted_at")  # noqa: E711
        ))
        return result.scalar_one_or_none()

    async def list_deleted(self, business_ids: list[UUID] | None = None) -> list[Customer]:
        statement = select(Customer).where(Customer.properties.has_key("deleted_at"))  # noqa: E711
        if business_ids is not None:
            statement = statement.where(Customer.business_id.in_(business_ids))
        result = await self.session.execute(statement.order_by(Customer.updated_at.desc()))
        return list(result.scalars())

    async def permanently_delete(self, customer: Customer) -> None:
        await self.session.delete(customer)
        await self.session.commit()

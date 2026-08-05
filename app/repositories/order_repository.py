from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.basket import Basket
from app.models.customer import Customer
from app.models.order import Order


class OrderRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, order: Order, lines: list[Basket]) -> Order:
        self.session.add(order)
        await self.session.flush()
        for line in lines:
            line.order_uuid = order.uuid
        self.session.add_all(lines)
        await self.session.commit()
        return await self.get(order.uuid)  # type: ignore[return-value]

    async def get(self, order_id: UUID, *, for_update: bool = False) -> Order | None:
        statement = (
            select(Order)
            .where(Order.uuid == order_id)
            .options(
                selectinload(Order.customer).selectinload(Customer.business),
                selectinload(Order.attendant),
                selectinload(Order.basket_entries).selectinload(Basket.item),
            )
        )
        if for_update:
            statement = statement.with_for_update()
        result = await self.session.execute(statement)
        return result.scalar_one_or_none()

    async def list(
        self, *, shop_ids: list[UUID], limit: int, offset: int
    ) -> list[Order]:
        result = await self.session.execute(
            select(Order)
            .join(Customer)
            .where(Customer.business_id.in_(shop_ids))
            .options(
                selectinload(Order.customer).selectinload(Customer.business),
                selectinload(Order.attendant),
                selectinload(Order.basket_entries).selectinload(Basket.item),
            )
            .order_by(Order.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars())

    async def commit(self, order: Order) -> Order:
        await self.session.commit()
        return await self.get(order.uuid)  # type: ignore[return-value]

    async def rollback(self) -> None:
        await self.session.rollback()

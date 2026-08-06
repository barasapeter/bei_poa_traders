from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.basket import Basket
from app.models.customer import Customer
from app.models.order import Order
from app.models.order import OrderStage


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
            .where(Order.uuid == order_id, ~Order.properties.has_key("deleted_at"))  # noqa: E711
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
        self,
        *,
        shop_ids: list[UUID],
        limit: int,
        offset: int,
        stage: OrderStage | None = None,
    ) -> list[Order]:
        statement = (
            select(Order)
            .join(Customer)
            .where(Customer.business_id.in_(shop_ids))
            .where(~Order.properties.has_key("deleted_at"))  # noqa: E711
            .options(
                selectinload(Order.customer).selectinload(Customer.business),
                selectinload(Order.attendant),
                selectinload(Order.basket_entries).selectinload(Basket.item),
            )
        )
        if stage is not None:
            statement = statement.where(Order.stage == stage)
        result = await self.session.execute(
            statement.order_by(Order.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars())

    async def commit(self, order: Order) -> Order:
        await self.session.commit()
        return await self.get(order.uuid)  # type: ignore[return-value]

    async def rollback(self) -> None:
        await self.session.rollback()

    async def get_deleted(self, order_id: UUID) -> Order | None:
        result = await self.session.execute(select(Order).where(
            Order.uuid == order_id, Order.properties.has_key("deleted_at")  # noqa: E711
        ))
        return result.scalar_one_or_none()

    async def list_deleted(self, shop_ids: list[UUID] | None = None) -> list[Order]:
        statement = select(Order).where(Order.properties.has_key("deleted_at"))  # noqa: E711
        if shop_ids is not None:
            statement = statement.join(Customer).where(Customer.business_id.in_(shop_ids))
        result = await self.session.execute(statement.order_by(Order.updated_at.desc()))
        return list(result.scalars())

    async def permanently_delete(self, order: Order) -> None:
        await self.session.delete(order)
        await self.session.commit()

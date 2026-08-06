from decimal import Decimal
from uuid import UUID

from sqlalchemy import Numeric, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.attendant import Attendant, AttendantRole
from app.models.basket import Basket
from app.models.customer import Customer
from app.models.item import Item
from app.models.order import Order, OrderStage


class DashboardRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def summary(self, *, shop_ids: list[UUID], owner_id: UUID) -> dict:
        if not shop_ids:
            return {
                "total_products": 0,
                "total_customers": 0,
                "total_orders": 0,
                "revenue": Decimal("0"),
                "total_cashiers": 0,
                "recent_orders": [],
                "low_stock_items": [],
            }

        product_count = await self.session.scalar(
            select(func.count(Item.uuid)).where(Item.shop_uuid.in_(shop_ids), ~Item.properties.has_key("deleted_at"))  # noqa: E711
        )
        customer_count = await self.session.scalar(
            select(func.count(Customer.uuid)).where(
                Customer.business_id.in_(shop_ids), ~Customer.properties.has_key("deleted_at")  # noqa: E711
            )
        )
        order_scope = select(Order.uuid).join(Customer).where(
            Customer.business_id.in_(shop_ids), ~Order.properties.has_key("deleted_at")  # noqa: E711
        )
        order_count = await self.session.scalar(
            select(func.count()).select_from(order_scope.subquery())
        )
        basket_totals = (
            select(
                Basket.order_uuid,
                func.coalesce(func.sum(Basket.total_cost), 0).label("total"),
            )
            .group_by(Basket.order_uuid)
            .subquery()
        )
        recorded_payment = cast(
            Order.properties["recorded_payment_amount"].astext, Numeric(14, 2)
        )
        effective_total = func.coalesce(recorded_payment, basket_totals.c.total, 0)
        revenue = await self.session.scalar(
            select(func.coalesce(func.sum(effective_total), 0))
            .select_from(Order)
            .join(Customer, Order.customer_uuid == Customer.uuid)
            .outerjoin(basket_totals, basket_totals.c.order_uuid == Order.uuid)
            .where(
                Customer.business_id.in_(shop_ids),
                Order.stage.in_([OrderStage.PAID, OrderStage.SHIPPED]),
                ~Order.properties.has_key("deleted_at"),  # noqa: E711
            )
        )
        cashier_count = await self.session.scalar(
            select(func.count(Attendant.uuid)).where(
                Attendant.role == AttendantRole.CASHIER,
                Attendant.properties["created_by"].astext == str(owner_id),
                ~Attendant.properties.has_key("deleted_at"),  # noqa: E711
            )
        )

        recent_result = await self.session.execute(
            select(
                Order.uuid,
                Order.stage,
                Order.status,
                Order.created_at,
                Order.attendant_uuid,
                Customer.name.label("customer_name"),
                Attendant.name.label("attendant_name"),
                effective_total.label("total"),
            )
            .join(Customer, Order.customer_uuid == Customer.uuid)
            .join(Attendant, Order.attendant_uuid == Attendant.uuid)
            .outerjoin(basket_totals, basket_totals.c.order_uuid == Order.uuid)
            .where(Customer.business_id.in_(shop_ids), ~Order.properties.has_key("deleted_at"))  # noqa: E711
            .order_by(Order.created_at.desc())
            .limit(5)
        )
        recent_orders = [dict(row._mapping) for row in recent_result]

        low_stock_result = await self.session.execute(
            select(Item)
            .where(Item.shop_uuid.in_(shop_ids), Item.stock <= 10, ~Item.properties.has_key("deleted_at"))  # noqa: E711
            .order_by(Item.stock.asc(), Item.name)
            .limit(5)
        )
        low_stock_items = list(low_stock_result.scalars())

        return {
            "total_products": product_count or 0,
            "total_customers": customer_count or 0,
            "total_orders": order_count or 0,
            "revenue": revenue or Decimal("0"),
            "total_cashiers": cashier_count or 0,
            "recent_orders": recent_orders,
            "low_stock_items": low_stock_items,
        }

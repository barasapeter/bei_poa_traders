from __future__ import annotations

import enum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Enum, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, PropertiesMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.attendant import Attendant
    from app.models.basket import Basket
    from app.models.customer import Customer


class OrderStage(str, enum.Enum):  # noqa: UP042
    PLACED = "placed"
    PAID = "paid"
    SHIPPED = "shipped"


class Order(UUIDPrimaryKeyMixin, PropertiesMixin, TimestampMixin, Base):
    __tablename__ = "orders"
    __table_args__ = (
        Index("ix_orders_customer_uuid", "customer_uuid"),
        Index("ix_orders_attendant_uuid", "attendant_uuid"),
        Index("ix_orders_basket_uuid", "basket_uuid"),
        Index("ix_orders_stage", "stage"),
        Index("ix_orders_status", "status"),
    )

    customer_uuid: Mapped[UUID] = mapped_column(
        ForeignKey("customers.uuid", ondelete="RESTRICT"), nullable=False
    )
    attendant_uuid: Mapped[UUID] = mapped_column(
        ForeignKey("attendants.uuid", ondelete="RESTRICT"), nullable=False
    )
    basket_uuid: Mapped[UUID | None] = mapped_column(
        ForeignKey(
            "baskets.uuid",
            ondelete="SET NULL",
            use_alter=True,
            name="fk_orders_basket_uuid",
        ),
        unique=True,
    )
    stage: Mapped[OrderStage] = mapped_column(
        Enum(OrderStage, name="order_stage"), nullable=False, default=OrderStage.PLACED
    )
    status: Mapped[str] = mapped_column(String(64), nullable=False, default="pending")

    customer: Mapped[Customer] = relationship(back_populates="orders")
    attendant: Mapped[Attendant] = relationship(back_populates="orders")
    basket: Mapped[Basket | None] = relationship(
        foreign_keys=[basket_uuid], post_update=True
    )
    basket_entries: Mapped[list[Basket]] = relationship(
        back_populates="order", foreign_keys="Basket.order_uuid"
    )

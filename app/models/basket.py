from __future__ import annotations

from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Index, Numeric, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, PropertiesMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.item import Item
    from app.models.order import Order


class Basket(UUIDPrimaryKeyMixin, PropertiesMixin, TimestampMixin, Base):
    __tablename__ = "baskets"
    __table_args__ = (
        UniqueConstraint("order_uuid", "item_uuid", name="uq_baskets_order_uuid_item_uuid"),
        Index("ix_baskets_order_uuid", "order_uuid"),
        Index("ix_baskets_item_uuid", "item_uuid"),
    )

    order_uuid: Mapped[UUID] = mapped_column(
        ForeignKey("orders.uuid", ondelete="CASCADE"), nullable=False
    )
    item_uuid: Mapped[UUID] = mapped_column(
        ForeignKey("items.uuid", ondelete="RESTRICT"), nullable=False
    )
    price_at_order: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 3), nullable=False)
    total_cost: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)

    order: Mapped[Order] = relationship(back_populates="basket_entries", foreign_keys=[order_uuid])
    item: Mapped[Item] = relationship(back_populates="basket_entries")

from __future__ import annotations

from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Index, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, PropertiesMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.attendant import Attendant
    from app.models.basket import Basket
    from app.models.shop import Shop


class Item(UUIDPrimaryKeyMixin, PropertiesMixin, TimestampMixin, Base):
    __tablename__ = "items"
    __table_args__ = (
        Index("ix_items_shop_uuid", "shop_uuid"),
        Index("ix_items_attendant_uuid", "attendant_uuid"),
        Index("ix_items_shop_name", "shop_uuid", "name"),
    )

    shop_uuid: Mapped[UUID] = mapped_column(
        ForeignKey("shops.uuid", ondelete="RESTRICT"), nullable=False
    )
    attendant_uuid: Mapped[UUID] = mapped_column(
        ForeignKey("attendants.uuid", ondelete="RESTRICT"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(String(64), nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    shop: Mapped[Shop] = relationship(back_populates="items")
    attendant: Mapped[Attendant] = relationship(back_populates="items")
    basket_entries: Mapped[list[Basket]] = relationship(back_populates="item")

    @property
    def attendant_name(self) -> str:
        return self.attendant.name

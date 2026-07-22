from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, PropertiesMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.order import Order
    from app.models.shop import Shop


class Customer(UUIDPrimaryKeyMixin, PropertiesMixin, TimestampMixin, Base):
    __tablename__ = "customers"
    __table_args__ = (Index("ix_customers_business_id", "business_id"),)

    business_id: Mapped[UUID] = mapped_column(
        ForeignKey("shops.uuid", ondelete="RESTRICT"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    id_number: Mapped[str | None] = mapped_column(String(64), index=True)
    business_name: Mapped[str | None] = mapped_column(String(255), index=True)
    location: Mapped[str | None] = mapped_column(String(255))

    business: Mapped[Shop] = relationship(back_populates="customers")
    orders: Mapped[list[Order]] = relationship(back_populates="customer")

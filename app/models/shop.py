from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, PropertiesMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.attendant import Attendant
    from app.models.customer import Customer
    from app.models.item import Item


class Shop(UUIDPrimaryKeyMixin, PropertiesMixin, TimestampMixin, Base):
    __tablename__ = "shops"
    __table_args__ = (Index("ix_shops_owner_uuid", "owner_uuid"),)

    owner_uuid: Mapped[UUID] = mapped_column(
        ForeignKey("attendants.uuid", ondelete="RESTRICT"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    location: Mapped[str | None] = mapped_column(String(255))

    owner: Mapped[Attendant] = relationship(back_populates="owned_shops")
    customers: Mapped[list[Customer]] = relationship(back_populates="business")
    items: Mapped[list[Item]] = relationship(back_populates="shop")

from __future__ import annotations

import enum
from typing import TYPE_CHECKING

from sqlalchemy import Enum, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, PropertiesMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.item import Item
    from app.models.order import Order
    from app.models.shop import Shop


class AttendantRole(str, enum.Enum):  # noqa: UP042
    ADMIN = "admin"
    CASHIER = "cashier"


class Attendant(UUIDPrimaryKeyMixin, PropertiesMixin, TimestampMixin, Base):
    __tablename__ = "attendants"
    __table_args__ = (Index("ix_attendants_role", "role"),)

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    id_number: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False
    )
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    id_image_url: Mapped[str | None] = mapped_column(String(2048))
    avatar_image_url: Mapped[str | None] = mapped_column(String(2048))
    role: Mapped[AttendantRole] = mapped_column(
        Enum(AttendantRole, name="attendant_role"),
        nullable=False,
        default=AttendantRole.CASHIER,
    )

    owned_shops: Mapped[list[Shop]] = relationship(back_populates="owner")
    items: Mapped[list[Item]] = relationship(back_populates="attendant")
    orders: Mapped[list[Order]] = relationship(back_populates="attendant")

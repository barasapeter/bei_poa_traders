from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import DateTime, Index, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.timezone import now_eat
from app.database.base import Base, UUIDPrimaryKeyMixin


class AuditEvent(UUIDPrimaryKeyMixin, Base):
    """Immutable business activity record."""

    __tablename__ = "audit_events"
    __table_args__ = (
        Index("ix_audit_events_business_created", "business_uuid", "created_at"),
        Index("ix_audit_events_actor_uuid", "actor_uuid"),
        Index("ix_audit_events_entity", "entity_type", "entity_uuid"),
        Index("ix_audit_events_action", "action"),
    )

    business_uuid: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False)
    actor_uuid: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False)
    actor_name: Mapped[str] = mapped_column(String(255), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_uuid: Mapped[UUID | None] = mapped_column(PGUUID(as_uuid=True))
    entity_name: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    details: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now_eat, nullable=False
    )

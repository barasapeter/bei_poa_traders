from datetime import datetime
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_event import AuditEvent


class AuditRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def record(self, event: AuditEvent) -> AuditEvent:
        self.session.add(event)
        await self.session.commit()
        await self.session.refresh(event)
        return event

    async def list_for_businesses(
        self,
        business_ids: list[UUID],
        *,
        limit: int,
        offset: int,
        action: str | None = None,
        entity_type: str | None = None,
        actor_uuid: UUID | None = None,
        search: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
    ) -> list[AuditEvent]:
        statement = select(AuditEvent).where(AuditEvent.business_uuid.in_(business_ids))
        if action:
            statement = statement.where(AuditEvent.action == action)
        if entity_type:
            statement = statement.where(AuditEvent.entity_type == entity_type)
        if actor_uuid:
            statement = statement.where(AuditEvent.actor_uuid == actor_uuid)
        if search:
            pattern = f"%{search.strip()}%"
            statement = statement.where(or_(
                AuditEvent.actor_name.ilike(pattern),
                AuditEvent.entity_name.ilike(pattern),
                AuditEvent.description.ilike(pattern),
            ))
        if date_from:
            statement = statement.where(AuditEvent.created_at >= date_from)
        if date_to:
            statement = statement.where(AuditEvent.created_at <= date_to)
        result = await self.session.execute(
            statement.order_by(AuditEvent.created_at.desc()).limit(limit).offset(offset)
        )
        return list(result.scalars())

    async def count_for_businesses(self, business_ids: list[UUID]) -> int:
        result = await self.session.execute(
            select(func.count()).select_from(AuditEvent).where(
                AuditEvent.business_uuid.in_(business_ids)
            )
        )
        return int(result.scalar_one())

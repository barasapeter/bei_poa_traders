from typing import Any
from uuid import UUID

from app.models.attendant import Attendant, AttendantRole
from app.models.audit_event import AuditEvent
from app.repositories.audit_repository import AuditRepository
from app.services.shop_service import ShopService


class AuditService:
    def __init__(self, repository: AuditRepository, shop_service: ShopService) -> None:
        self.repository = repository
        self.shop_service = shop_service

    async def primary_business_uuid(self, actor: Attendant) -> UUID | None:
        shops = await self.shop_service.list_shops(attendant=actor)
        return shops[0].uuid if shops else None

    async def record(
        self,
        *,
        actor: Attendant,
        business_uuid: UUID,
        action: str,
        entity_type: str,
        entity_uuid: UUID | None,
        entity_name: str | None,
        description: str,
        details: dict[str, Any] | None = None,
    ) -> AuditEvent:
        return await self.repository.record(AuditEvent(
            business_uuid=business_uuid,
            actor_uuid=actor.uuid,
            actor_name=actor.name,
            actor_role=actor.role.value,
            action=action,
            entity_type=entity_type,
            entity_uuid=entity_uuid,
            entity_name=entity_name,
            description=description,
            details=details or {},
        ))

    async def list_events(self, *, actor: Attendant, **filters):
        if actor.role != AttendantRole.ADMIN:
            from fastapi import HTTPException, status
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only administrators can view the audit trail.")  # noqa: E501
        shops = await self.shop_service.list_shops(attendant=actor)
        ids = [shop.uuid for shop in shops]
        if not ids:
            return []
        return await self.repository.list_for_businesses(ids, **filters)

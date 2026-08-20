from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request

from app.api.v1.dependencies.services import get_attendant_service, get_audit_service
from app.schemas.audit import AuditEventRead
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService

router = APIRouter()


@router.get("", response_model=list[AuditEventRead])
async def list_audit_events(
    request: Request,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    action: str | None = Query(default=None, max_length=100),
    entity_type: str | None = Query(default=None, max_length=64),
    actor_uuid: UUID | None = Query(default=None),
    search: str | None = Query(default=None, max_length=255),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    attendant_service: AttendantService = Depends(get_attendant_service),
    audit_service: AuditService = Depends(get_audit_service),
) -> list[AuditEventRead]:
    actor = await attendant_service.get_authenticated_attendant(request=request)
    return await audit_service.list_events(
        actor=actor, limit=limit, offset=offset, action=action,
        entity_type=entity_type, actor_uuid=actor_uuid, search=search,
        date_from=date_from, date_to=date_to,
    )

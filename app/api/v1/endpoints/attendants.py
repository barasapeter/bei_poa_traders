from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.api.v1.dependencies.services import get_attendant_service, get_audit_service
from app.models.attendant import AttendantRole
from app.schemas.attendant import AttendantCreate, AttendantRead, AttendantUpdate
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService

router = APIRouter()


def _require_admin(attendant) -> None:
    if attendant.role != AttendantRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can manage attendants.",
        )


@router.post("", response_model=AttendantRead, status_code=status.HTTP_201_CREATED)
async def create_attendant(
    payload: AttendantCreate,
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
    audit: AuditService = Depends(get_audit_service),
) -> AttendantRead:
    administrator = None
    if payload.role == AttendantRole.CASHIER:
        administrator = await service.get_authenticated_attendant(request=request)
        _require_admin(administrator)
        payload = payload.model_copy(deep=True)
        payload.properties["created_by"] = str(administrator.uuid)
        payload.properties["account"] = "inactive"
    elif await service.has_administrator():
        administrator = await service.get_authenticated_attendant(request=request)
        _require_admin(administrator)
    created = await service.create_attendant(payload)
    if administrator is not None:
        business_uuid = await audit.primary_business_uuid(administrator)
        if business_uuid:
            await audit.record(actor=administrator, business_uuid=business_uuid, action="cashier.created", entity_type="cashier", entity_uuid=created.uuid, entity_name=created.name, description=f"Created cashier account for {created.name}", details={"role": created.role.value})
    return created


@router.get("", response_model=list[AttendantRead])
async def list_attendants(
    request: Request,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    service: AttendantService = Depends(get_attendant_service),
) -> list[AttendantRead]:
    administrator = await service.get_authenticated_attendant(request=request)
    _require_admin(administrator)
    return await service.list_attendants(limit=limit, offset=offset)


@router.get("/{attendant_id}", response_model=AttendantRead)
async def get_attendant(
    attendant_id: UUID,
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
) -> AttendantRead:
    attendant = await service.get_authenticated_attendant(request=request)
    if attendant.uuid != attendant_id:
        _require_admin(attendant)
    return await service.get_attendant(attendant_id)


@router.patch("/{attendant_id}", response_model=AttendantRead)
async def update_attendant(
    attendant_id: UUID,
    payload: AttendantUpdate,
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
    audit: AuditService = Depends(get_audit_service),
) -> AttendantRead:
    attendant = await service.get_session_attendant(request=request)
    if attendant is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication is required.",
        )
    if attendant.uuid != attendant_id:
        attendant = await service.get_authenticated_attendant(request=request)
        _require_admin(attendant)
    else:
        if attendant.properties.get("account") == "disabled":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is suspended.",
            )
        # Self-service profile updates must not be able to change the attendant's
        # role. Re-validate without that field so it remains unset; assigning None
        # would otherwise produce an UPDATE that violates the NOT NULL constraint.
        payload = AttendantUpdate.model_validate(
            payload.model_dump(exclude={"role"}, exclude_unset=True)
        )
        if payload.properties is not None:
            allowed = {"contacts", "email", "address"}
            payload.properties = {
                key: value
                for key, value in payload.properties.items()
                if key in allowed
            }
        if (
            attendant.properties.get("account") == "inactive"
            and payload.password is None
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Change the temporary password to activate your account.",
            )
    updated = await service.update_attendant(attendant_id, payload)
    business_uuid = await audit.primary_business_uuid(attendant)
    if business_uuid:
        await audit.record(actor=attendant, business_uuid=business_uuid, action="profile.updated", entity_type="cashier" if updated.role == AttendantRole.CASHIER else "administrator", entity_uuid=updated.uuid, entity_name=updated.name, description=f"Updated profile for {updated.name}", details={"changed_fields": list(payload.model_dump(exclude_unset=True))})
    return updated


@router.delete("/{attendant_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendant(
    attendant_id: UUID,
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
) -> None:
    administrator = await service.get_authenticated_attendant(request=request)
    _require_admin(administrator)
    await service.delete_attendant(attendant_id)

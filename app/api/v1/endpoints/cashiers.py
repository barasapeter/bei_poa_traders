from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status

from app.api.v1.dependencies.services import get_attendant_service, get_audit_service, get_cashier_service
from app.schemas.attendant import CashierRead, CashierStatusUpdate
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService
from app.services.cashier_service import CashierService

router = APIRouter()



async def authenticated_administrator(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    return await service.get_authenticated_attendant(request=request)


@router.get("", response_model=list[CashierRead])
async def list_cashiers(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    account_status: str | None = Query(default=None, alias="status"),
    administrator=Depends(authenticated_administrator),
    service: CashierService = Depends(get_cashier_service),
) -> list[CashierRead]:
    return await service.list_cashiers(
        administrator=administrator,
        limit=limit,
        offset=offset,
        account_status=account_status,
    )


@router.get("/summary")
async def cashier_summary(
    administrator=Depends(authenticated_administrator),
    service: CashierService = Depends(get_cashier_service),
) -> dict[str, int]:
    return await service.summary(administrator=administrator)


@router.patch("/{cashier_id}/status", response_model=CashierRead)
async def update_cashier_status(
    cashier_id: UUID,
    payload: CashierStatusUpdate,
    request: Request,
    administrator=Depends(authenticated_administrator),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: CashierService = Depends(get_cashier_service),
    audit: AuditService = Depends(get_audit_service),
) -> CashierRead:
    if payload.status == "disabled":
        attendant_service.require_elevated_session(request=request)
    cashier = await service.update_status(
        cashier_id, payload.status, administrator=administrator
    )
    business_uuid = await audit.primary_business_uuid(administrator)
    if business_uuid:
        await audit.record(actor=administrator, business_uuid=business_uuid, action="cashier.status_changed", entity_type="cashier", entity_uuid=cashier.uuid, entity_name=cashier.name, description=f"Changed {cashier.name}'s account status to {cashier.status}", details={"status": cashier.status})
    return cashier


@router.post("/{cashier_id}/reset-password", response_model=CashierRead)
async def reset_cashier_password(
    cashier_id: UUID,
    request: Request,
    administrator=Depends(authenticated_administrator),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: CashierService = Depends(get_cashier_service),
    audit: AuditService = Depends(get_audit_service),
) -> CashierRead:
    attendant_service.require_elevated_session(request=request)
    cashier = await service.reset_password(cashier_id, administrator=administrator)
    business_uuid = await audit.primary_business_uuid(administrator)
    if business_uuid:
        await audit.record(actor=administrator, business_uuid=business_uuid, action="cashier.password_reset", entity_type="cashier", entity_uuid=cashier.uuid, entity_name=cashier.name, description=f"Reset password for {cashier.name}")
    return cashier


@router.delete("/{cashier_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_cashier(
    cashier_id: UUID,
    request: Request,
    administrator=Depends(authenticated_administrator),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: CashierService = Depends(get_cashier_service),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    attendant_service.require_elevated_session(request=request)
    cashier = await service._owned_cashier(cashier_id, administrator=administrator)
    await service.delete_cashier(cashier_id, administrator=administrator)
    business_uuid = await audit.primary_business_uuid(administrator)
    if business_uuid:
        await audit.record(actor=administrator, business_uuid=business_uuid, action="cashier.deleted", entity_type="cashier", entity_uuid=cashier.uuid, entity_name=cashier.name, description=f"Moved cashier {cashier.name} to Trash")

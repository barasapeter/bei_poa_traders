from uuid import UUID

from fastapi import APIRouter, Depends, Request

from app.api.v1.dependencies.services import get_attendant_service, get_cashier_service
from app.schemas.attendant import CashierRead, CashierStatusUpdate
from app.services.attendant_service import AttendantService
from app.services.cashier_service import CashierService

router = APIRouter()


async def authenticated_administrator(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    return await service.get_authenticated_attendant(request=request)


@router.get("", response_model=list[CashierRead])
async def list_cashiers(
    administrator=Depends(authenticated_administrator),
    service: CashierService = Depends(get_cashier_service),
) -> list[CashierRead]:
    return await service.list_cashiers(administrator=administrator)


@router.patch("/{cashier_id}/status", response_model=CashierRead)
async def update_cashier_status(
    cashier_id: UUID,
    payload: CashierStatusUpdate,
    request: Request,
    administrator=Depends(authenticated_administrator),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: CashierService = Depends(get_cashier_service),
) -> CashierRead:
    if payload.status == "disabled":
        attendant_service.require_elevated_session(request=request)
    return await service.update_status(
        cashier_id, payload.status, administrator=administrator
    )


@router.post("/{cashier_id}/reset-password", response_model=CashierRead)
async def reset_cashier_password(
    cashier_id: UUID,
    request: Request,
    administrator=Depends(authenticated_administrator),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: CashierService = Depends(get_cashier_service),
) -> CashierRead:
    attendant_service.require_elevated_session(request=request)
    return await service.reset_password(cashier_id, administrator=administrator)

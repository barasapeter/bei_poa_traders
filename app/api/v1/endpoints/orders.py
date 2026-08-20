from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status

from app.api.v1.dependencies.services import get_attendant_service, get_audit_service, get_order_service
from app.models.order import OrderStage
from app.schemas.order import OrderCreate, OrderRead, OrderStageUpdate
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService
from app.services.order_service import OrderService

router = APIRouter()


async def authenticated_attendant(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    return await service.get_authenticated_attendant(request=request)


@router.post("", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
async def create_order(
    payload: OrderCreate,
    request: Request,
    attendant=Depends(authenticated_attendant),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: OrderService = Depends(get_order_service),
    audit: AuditService = Depends(get_audit_service),
) -> OrderRead:
    attendant_service.require_elevated_session(request=request)
    order = await service.create_order(payload, attendant=attendant)
    await audit.record(actor=attendant, business_uuid=order.shop_uuid, action="order.created", entity_type="order", entity_uuid=order.uuid, entity_name=f"Order {str(order.uuid)[:8].upper()}", description=f"Created order for {order.customer_name}", details={"total": str(order.total), "line_count": len(order.lines), "stage": order.stage.value})
    return order


@router.get("", response_model=list[OrderRead])
async def list_orders(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    stage: OrderStage | None = Query(default=None),
    attendant=Depends(authenticated_attendant),
    service: OrderService = Depends(get_order_service),
) -> list[OrderRead]:
    return await service.list_orders(
        attendant=attendant, limit=limit, offset=offset, stage=stage
    )


@router.get("/{order_id}", response_model=OrderRead)
async def get_order(
    order_id: UUID,
    attendant=Depends(authenticated_attendant),
    service: OrderService = Depends(get_order_service),
) -> OrderRead:
    return await service.get_order(order_id, attendant=attendant)


@router.patch("/{order_id}/stage", response_model=OrderRead)
async def update_order_stage(
    order_id: UUID,
    payload: OrderStageUpdate,
    request: Request,
    attendant=Depends(authenticated_attendant),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: OrderService = Depends(get_order_service),
    audit: AuditService = Depends(get_audit_service),
) -> OrderRead:
    attendant_service.require_elevated_session(request=request)
    previous = await service.get_order(order_id, attendant=attendant)
    order = await service.update_stage(
        order_id,
        payload.stage,
        attendant=attendant,
        recorded_amount=payload.recorded_amount,
        payment_note=payload.payment_note,
    )
    await audit.record(actor=attendant, business_uuid=order.shop_uuid, action=f"order.{order.stage.value}", entity_type="order", entity_uuid=order.uuid, entity_name=f"Order {str(order.uuid)[:8].upper()}", description=f"Moved order from {previous.stage.value} to {order.stage.value}", details={"from_stage": previous.stage.value, "to_stage": order.stage.value, "recorded_amount": str(payload.recorded_amount) if payload.recorded_amount is not None else None, "payment_note": payload.payment_note})
    return order


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_order(
    order_id: UUID,
    request: Request,
    attendant=Depends(authenticated_attendant),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: OrderService = Depends(get_order_service),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    attendant_service.require_elevated_session(request=request)
    order = await service.get_order(order_id, attendant=attendant)
    await service.delete_order(order_id, attendant=attendant)
    await audit.record(actor=attendant, business_uuid=order.shop_uuid, action="order.deleted", entity_type="order", entity_uuid=order.uuid, entity_name=f"Order {str(order.uuid)[:8].upper()}", description=f"Moved order for {order.customer_name} to Trash", details={"total": str(order.total), "stage": order.stage.value})

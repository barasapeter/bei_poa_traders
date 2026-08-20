from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status

from app.api.v1.dependencies.services import get_attendant_service, get_audit_service, get_item_service
from app.schemas.item import ItemCreate, ItemRead, ItemUpdate
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService
from app.services.item_service import ItemService

router = APIRouter()


async def authenticated_attendant(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    return await service.get_authenticated_attendant(request=request)


@router.get("", response_model=list[ItemRead])
async def list_items(
    shop_id: UUID | None = Query(default=None),
    search: str | None = Query(default=None, max_length=255),
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    attendant=Depends(authenticated_attendant),
    service: ItemService = Depends(get_item_service),
) -> list[ItemRead]:
    if shop_id is not None:
        return await service.list_items(
            shop_id, attendant=attendant, limit=limit, offset=offset
        )
    return await service.list_all_items(
        attendant=attendant, search=search, limit=limit, offset=offset
    )


@router.post("", response_model=ItemRead, status_code=status.HTTP_201_CREATED)
async def create_item(
    payload: ItemCreate,
    attendant=Depends(authenticated_attendant),
    service: ItemService = Depends(get_item_service),
    audit: AuditService = Depends(get_audit_service),
) -> ItemRead:
    item = await service.create_item(payload, attendant=attendant)
    await audit.record(actor=attendant, business_uuid=item.shop_uuid, action="product.created", entity_type="product", entity_uuid=item.uuid, entity_name=item.name, description=f"Created product {item.name}", details={"price": str(item.price), "stock": item.stock, "unit": item.unit})
    return item


@router.get("/{item_id}", response_model=ItemRead)
async def get_item(
    item_id: UUID,
    attendant=Depends(authenticated_attendant),
    service: ItemService = Depends(get_item_service),
) -> ItemRead:
    return await service.get_item(item_id, attendant=attendant)


@router.patch("/{item_id}", response_model=ItemRead)
async def update_item(
    item_id: UUID,
    payload: ItemUpdate,
    attendant=Depends(authenticated_attendant),
    service: ItemService = Depends(get_item_service),
    audit: AuditService = Depends(get_audit_service),
) -> ItemRead:
    item = await service.update_item(item_id, payload, attendant=attendant)
    await audit.record(actor=attendant, business_uuid=item.shop_uuid, action="product.updated", entity_type="product", entity_uuid=item.uuid, entity_name=item.name, description=f"Updated product {item.name}", details={"changed_fields": list(payload.model_dump(exclude_unset=True))})
    return item


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_item(
    item_id: UUID,
    request: Request,
    attendant=Depends(authenticated_attendant),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: ItemService = Depends(get_item_service),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    attendant_service.require_elevated_session(request=request)
    item = await service.get_item(item_id, attendant=attendant)
    await service.delete_item(item_id, attendant=attendant)
    await audit.record(actor=attendant, business_uuid=item.shop_uuid, action="product.deleted", entity_type="product", entity_uuid=item.uuid, entity_name=item.name, description=f"Moved product {item.name} to Trash")

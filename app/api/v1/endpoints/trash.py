from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.exc import IntegrityError

from app.api.v1.dependencies.repositories import (
    get_attendant_repository,
    get_customer_repository,
    get_item_repository,
    get_order_repository,
)
from app.api.v1.dependencies.services import get_attendant_service, get_audit_service
from app.models.attendant import AttendantRole
from app.repositories.attendant_repository import AttendantRepository
from app.repositories.customer_repository import CustomerRepository
from app.repositories.item_repository import ItemRepository
from app.repositories.order_repository import OrderRepository
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService

router = APIRouter()


async def elevated_admin(
    request: Request, service: AttendantService = Depends(get_attendant_service)
):
    attendant = await service.get_authenticated_attendant(request=request)
    if attendant.role != AttendantRole.ADMIN:
        raise HTTPException(
            status_code=403, detail="Only administrators can access Trash."
        )
    service.require_elevated_session(request=request)
    return attendant


@router.get("")
async def list_trash(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    admin=Depends(elevated_admin),
    items: ItemRepository = Depends(get_item_repository),
    customers: CustomerRepository = Depends(get_customer_repository),
    orders: OrderRepository = Depends(get_order_repository),
    attendants: AttendantRepository = Depends(get_attendant_repository),
):
    deleted_items = await items.list_deleted()
    deleted_customers = await customers.list_deleted()
    deleted_orders = await orders.list_deleted()
    deleted_cashiers = await attendants.list_deleted_cashiers()

    async def deletion_context(record):
        deleted_by = record.properties.get("deleted_by")
        deleted_by_name = "Unknown administrator"
        if deleted_by:
            try:
                attendant = await attendants.get(UUID(deleted_by))
                if attendant is not None:
                    deleted_by_name = attendant.name
            except (TypeError, ValueError):
                pass
        return {
            "deleted_at": record.properties.get("deleted_at"),
            "deleted_by_name": deleted_by_name,
            "created_at": record.created_at,
        }

    records = []
    for item in deleted_items:
        records.append(
            {
                "type": "product",
                "uuid": item.uuid,
                "name": item.name,
                **await deletion_context(item),
                "details": {
                    "description": item.description,
                    "unit": item.unit,
                    "price": item.price,
                    "stock": item.stock,
                },
            }
        )
    for customer in deleted_customers:
        records.append(
            {
                "type": "customer",
                "uuid": customer.uuid,
                "name": customer.name,
                **await deletion_context(customer),
                "details": {
                    "id_number": customer.id_number,
                    "business_name": customer.business_name,
                    "location": customer.location,
                    "phone": (customer.properties.get("contacts") or {}).get(
                        "main_phone"
                    ),
                },
            }
        )
    for order in deleted_orders:
        records.append(
            {
                "type": "order",
                "uuid": order.uuid,
                "name": f"Order {str(order.uuid)[:8].upper()}",
                **await deletion_context(order),
                "details": {
                    "stage": order.stage.value,
                    "status": order.status,
                    "total": order.properties.get("recorded_amount")
                    or order.properties.get("calculated_total"),
                    "customer_reference": str(order.customer_uuid)[:8].upper(),
                },
            }
        )
    for cashier in deleted_cashiers:
        contacts = cashier.properties.get("contacts") or {}
        records.append(
            {
                "type": "cashier",
                "uuid": cashier.uuid,
                "name": cashier.name,
                **await deletion_context(cashier),
                "details": {
                    "id_number": cashier.id_number,
                    "phone": contacts.get("main_phone"),
                    "previous_status": cashier.properties.get(
                        "status_before_deleted", "active"
                    ),
                },
            }
        )
    records.sort(key=lambda record: record["deleted_at"] or "", reverse=True)
    return records[offset : offset + limit]


async def _deleted_record(
    record_type: str,
    record_id: UUID,
    items: ItemRepository,
    customers: CustomerRepository,
    orders: OrderRepository,
    attendants: AttendantRepository,
):
    if record_type == "product":
        return items, await items.get_deleted(record_id)
    if record_type == "customer":
        return customers, await customers.get_deleted(record_id)
    if record_type == "order":
        return orders, await orders.get_deleted(record_id)
    if record_type == "cashier":
        record = await attendants.get_deleted(record_id)
        if record is not None and record.role != AttendantRole.CASHIER:
            record = None
        return attendants, record
    raise HTTPException(status_code=404, detail="Trash item not found.")


async def _record_business_uuid(record_type: str, record, audit: AuditService, admin):
    if record_type == "product":
        return record.shop_uuid
    if record_type == "customer":
        return record.business_id
    if record_type == "order":
        return record.customer.business_id
    return await audit.primary_business_uuid(admin)


@router.post(
    "/{record_type}/{record_id}/restore", status_code=status.HTTP_204_NO_CONTENT
)
async def restore_record(
    record_type: str,
    record_id: UUID,
    admin=Depends(elevated_admin),
    items: ItemRepository = Depends(get_item_repository),
    customers: CustomerRepository = Depends(get_customer_repository),
    orders: OrderRepository = Depends(get_order_repository),
    attendants: AttendantRepository = Depends(get_attendant_repository),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    repository, record = await _deleted_record(
        record_type, record_id, items, customers, orders, attendants
    )
    if record is None:
        raise HTTPException(status_code=404, detail="Trash item not found.")
    business_uuid = await _record_business_uuid(record_type, record, audit, admin)
    entity_name = getattr(record, "name", f"Order {str(record.uuid)[:8].upper()}")

    if record_type == "product":
        existing = await items.get_by_shop_and_name(
            shop_id=record.shop_uuid, name=record.name
        )
        if existing is not None:
            raise HTTPException(
                status_code=409,
                detail="An active product with this name already exists in the shop.",
            )
    elif record_type == "customer" and record.id_number:
        existing = await customers.get_by_id_number(
            business_id=record.business_id, id_number=record.id_number
        )
        if existing is not None:
            raise HTTPException(
                status_code=409,
                detail="An active customer with this ID number already exists in the shop.",
            )
    elif record_type == "cashier":
        previous_status = record.properties.pop("status_before_deleted", "active")
        record.properties["account"] = (
            previous_status
            if previous_status in {"active", "inactive", "disabled"}
            else "active"
        )

    record.properties.pop("deleted_at", None)
    record.properties.pop("deleted_by", None)
    record.properties["restored_by"] = str(admin.uuid)
    await repository.session.commit()
    if business_uuid:
        await audit.record(actor=admin, business_uuid=business_uuid, action=f"{record_type}.restored", entity_type=record_type, entity_uuid=record.uuid, entity_name=entity_name, description=f"Restored {entity_name} from Trash")


@router.delete("/{record_type}/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
async def permanently_delete(
    record_type: str,
    record_id: UUID,
    admin=Depends(elevated_admin),
    items: ItemRepository = Depends(get_item_repository),
    customers: CustomerRepository = Depends(get_customer_repository),
    orders: OrderRepository = Depends(get_order_repository),
    attendants: AttendantRepository = Depends(get_attendant_repository),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    repository, record = await _deleted_record(
        record_type, record_id, items, customers, orders, attendants
    )
    if record is None:
        raise HTTPException(status_code=404, detail="Trash item not found.")
    business_uuid = await _record_business_uuid(record_type, record, audit, admin)
    entity_name = getattr(record, "name", f"Order {str(record.uuid)[:8].upper()}")
    try:
        await repository.permanently_delete(record)
    except IntegrityError:
        await repository.session.rollback()
        raise HTTPException(
            status_code=409, detail="Delete related records from Trash first."
        ) from None
    if business_uuid:
        await audit.record(actor=admin, business_uuid=business_uuid, action=f"{record_type}.permanently_deleted", entity_type=record_type, entity_uuid=record_id, entity_name=entity_name, description=f"Permanently deleted {entity_name}")


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def clear_trash(
    admin=Depends(elevated_admin),
    items: ItemRepository = Depends(get_item_repository),
    customers: CustomerRepository = Depends(get_customer_repository),
    orders: OrderRepository = Depends(get_order_repository),
    attendants: AttendantRepository = Depends(get_attendant_repository),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    """Permanently remove every currently deleted record in one transaction."""
    deleted_orders = await orders.list_deleted()
    deleted_items = await items.list_deleted()
    deleted_customers = await customers.list_deleted()
    deleted_cashiers = await attendants.list_deleted_cashiers()
    session = items.session
    try:
        # Delete dependants first; SQLAlchemy then resolves remaining FK ordering.
        for record in [
            *deleted_orders,
            *deleted_items,
            *deleted_customers,
            *deleted_cashiers,
        ]:
            await session.delete(record)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=409,
            detail="Some deleted records are still referenced by active data. Delete those related records first.",
        ) from None
    business_uuid = await audit.primary_business_uuid(admin)
    if business_uuid:
        total = len(deleted_orders) + len(deleted_items) + len(deleted_customers) + len(deleted_cashiers)
        await audit.record(actor=admin, business_uuid=business_uuid, action="trash.cleared", entity_type="trash", entity_uuid=None, entity_name="Trash", description=f"Permanently cleared {total} records from Trash", details={"record_count": total})

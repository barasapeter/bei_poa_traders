from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status

from app.core.exceptions import NotFoundError
from app.models.attendant import Attendant, AttendantRole
from app.models.basket import Basket
from app.models.order import Order, OrderStage
from app.repositories.customer_repository import CustomerRepository
from app.repositories.item_repository import ItemRepository
from app.repositories.order_repository import OrderRepository
from app.schemas.order import OrderCreate, OrderRead
from app.services.shop_service import ShopService


class OrderService:
    def __init__(
        self,
        order_repository: OrderRepository,
        customer_repository: CustomerRepository,
        item_repository: ItemRepository,
        shop_service: ShopService,
    ) -> None:
        self.order_repository = order_repository
        self.customer_repository = customer_repository
        self.item_repository = item_repository
        self.shop_service = shop_service

    async def create_order(
        self, payload: OrderCreate, *, attendant: Attendant
    ) -> OrderRead:
        customer = await self.customer_repository.get(payload.customer_uuid)
        if customer is None:
            raise NotFoundError("Customer not found.")
        await self.shop_service.get_shop(customer.business_id, attendant=attendant)

        quantities: dict[UUID, int] = {}
        for requested in payload.lines:
            quantities[requested.item_uuid] = (
                quantities.get(requested.item_uuid, 0)
                + requested.quantity
            )

        basket_lines: list[Basket] = []
        for item_id, quantity in quantities.items():
            item = await self.item_repository.get(item_id)
            if item is None:
                raise NotFoundError("One of the selected products was not found.")
            if item.shop_uuid != customer.business_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"{item.name} does not belong to the customer's shop.",
                )
            if quantity > item.stock:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Only {item.stock} {item.unit} of {item.name} is available.",
                )
            basket_lines.append(
                Basket(
                    item_uuid=item.uuid,
                    price_at_order=item.price,
                    quantity=quantity,
                    total_cost=(item.price * quantity).quantize(Decimal("0.01")),
                )
            )

        properties = {
            "notes": payload.notes,
            "delivery_details": payload.delivery_details,
            "created_by_attendant": str(attendant.uuid),
        }
        order = await self.order_repository.create(
            Order(
                customer_uuid=customer.uuid,
                attendant_uuid=attendant.uuid,
                stage=OrderStage.PLACED,
                status="pending",
                properties=properties,
            ),
            basket_lines,
        )
        return self._serialize(order)

    async def list_orders(
        self,
        *,
        attendant: Attendant,
        limit: int,
        offset: int,
        stage: OrderStage | None = None,
    ) -> list[OrderRead]:
        shops = await self.shop_service.list_shops(attendant=attendant)
        if not shops:
            return []
        orders = await self.order_repository.list(
            shop_ids=[shop.uuid for shop in shops],
            limit=limit,
            offset=offset,
            stage=stage,
        )
        return [self._serialize(order) for order in orders]

    async def get_order(
        self, order_id: UUID, *, attendant: Attendant
    ) -> OrderRead:
        order = await self._get_accessible_order(order_id, attendant=attendant)
        return self._serialize(order)

    async def delete_order(self, order_id: UUID, *, attendant: Attendant) -> None:
        if attendant.role != AttendantRole.ADMIN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only administrators can delete orders.")
        order = await self._get_accessible_order(order_id, attendant=attendant)
        order.properties["deleted_at"] = datetime.now(UTC).isoformat()
        order.properties["deleted_by"] = str(attendant.uuid)
        await self.order_repository.commit(order)

    async def update_stage(
        self,
        order_id: UUID,
        stage: OrderStage,
        *,
        attendant: Attendant,
        recorded_amount: Decimal | None = None,
        payment_note: str | None = None,
    ) -> OrderRead:
        order = await self._get_accessible_order(
            order_id, attendant=attendant, for_update=True
        )
        if stage == order.stage:
            return self._serialize(order)

        allowed = {
            OrderStage.PLACED: OrderStage.PAID,
            OrderStage.PAID: OrderStage.SHIPPED,
        }
        if allowed.get(order.stage) != stage:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Order must move from {order.stage.value} to "
                f"{allowed.get(order.stage).value if allowed.get(order.stage) else 'its next stage'}.",
            )

        if stage == OrderStage.PAID:
            calculated_total = sum(
                (line.total_cost for line in order.basket_entries), Decimal("0")
            ).quantize(Decimal("0.01"))
            payment_amount = (
                recorded_amount
                if recorded_amount is not None
                else calculated_total
            ).quantize(Decimal("0.01"))
            adjustment = (payment_amount - calculated_total).quantize(
                Decimal("0.01")
            )
            order.status = "paid"
            order.properties["paid_at"] = datetime.now(UTC).isoformat()
            order.properties["paid_by_attendant"] = str(attendant.uuid)
            order.properties["calculated_total"] = str(calculated_total)
            order.properties["recorded_payment_amount"] = str(payment_amount)
            order.properties["payment_adjustment"] = str(adjustment)
            order.properties["payment_adjustment_type"] = (
                "tip" if adjustment > 0 else "discount" if adjustment < 0 else "exact"
            )
            if payment_note:
                order.properties["payment_note"] = payment_note.strip()
        elif stage == OrderStage.SHIPPED:
            locked_items = []
            for line in order.basket_entries:
                item = await self.item_repository.get(line.item_uuid, for_update=True)
                if item is None:
                    await self.order_repository.rollback()
                    raise NotFoundError("An order product no longer exists.")
                if item.stock < line.quantity:
                    await self.order_repository.rollback()
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=f"Not enough {item.name} stock to check out this order.",
                    )
                locked_items.append((item, line.quantity))
            for item, quantity in locked_items:
                item.stock -= quantity
            order.status = "completed"
            order.properties["shipped_at"] = datetime.now(UTC).isoformat()
            order.properties["shipped_by_attendant"] = str(attendant.uuid)

        order.stage = stage
        updated = await self.order_repository.commit(order)
        return self._serialize(updated)

    async def _get_accessible_order(
        self,
        order_id: UUID,
        *,
        attendant: Attendant,
        for_update: bool = False,
    ) -> Order:
        order = await self.order_repository.get(order_id, for_update=for_update)
        if order is None:
            raise NotFoundError("Order not found.")
        await self.shop_service.get_shop(
            order.customer.business_id, attendant=attendant
        )
        return order

    @staticmethod
    def _serialize(order: Order) -> OrderRead:
        lines = [
            {
                "item_uuid": line.item_uuid,
                "item_name": line.item.name,
                "unit": line.item.unit,
                "price_at_order": line.price_at_order,
                "quantity": line.quantity,
                "total_cost": line.total_cost,
                "item_description": line.item.description,
                "item_properties": line.item.properties,
            }
            for line in order.basket_entries
        ]
        return OrderRead(
            uuid=order.uuid,
            customer_uuid=order.customer_uuid,
            customer_name=order.customer.name,
            customer_id_number=order.customer.id_number,
            customer_business_name=order.customer.business_name,
            customer_location=order.customer.location,
            customer_properties=order.customer.properties,
            shop_uuid=order.customer.business_id,
            shop_name=order.customer.business.name,
            shop_location=order.customer.business.location,
            shop_properties=order.customer.business.properties,
            attendant_uuid=order.attendant_uuid,
            attendant_name=order.attendant.name,
            attendant_role=order.attendant.role.value,
            stage=order.stage,
            status=order.status,
            total=sum((line.total_cost for line in order.basket_entries), Decimal("0")),
            lines=lines,
            properties=order.properties,
            created_at=order.created_at,
            updated_at=order.updated_at,
        )

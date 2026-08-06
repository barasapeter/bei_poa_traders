from uuid import UUID
from datetime import UTC, datetime

from fastapi import HTTPException, status

from app.core.exceptions import ConflictError, NotFoundError
from app.models.attendant import Attendant, AttendantRole
from app.models.customer import Customer
from app.models.shop import Shop
from app.repositories.customer_repository import CustomerRepository
from app.repositories.shop_repository import ShopRepository
from app.schemas.customer import CustomerCreate, CustomerUpdate


class CustomerService:
    def __init__(
        self,
        customer_repository: CustomerRepository,
        shop_repository: ShopRepository,
    ) -> None:
        self.customer_repository = customer_repository
        self.shop_repository = shop_repository

    async def available_shops(self, attendant: Attendant) -> list[Shop]:
        owner_id = self._owner_id_for(attendant)
        return await self.shop_repository.list_by_owner(owner_id)

    async def create_customer(
        self, payload: CustomerCreate, *, attendant: Attendant
    ) -> Customer:
        await self._ensure_shop_access(payload.business_id, attendant)
        if payload.id_number:
            existing = await self.customer_repository.get_by_id_number(
                business_id=payload.business_id, id_number=payload.id_number
            )
            if existing is not None:
                raise ConflictError(
                    "A customer with this ID number already exists in this shop."
                )

        data = payload.model_dump()
        properties = dict(data.pop("properties"))
        properties["created_by_attendant"] = str(attendant.uuid)
        return await self.customer_repository.create(
            Customer(**data, properties=properties)
        )

    async def get_customer(
        self, customer_id: UUID, *, attendant: Attendant
    ) -> Customer:
        customer = await self.customer_repository.get(customer_id)
        if customer is None:
            raise NotFoundError("Customer not found.")
        await self._ensure_shop_access(customer.business_id, attendant)
        return customer

    async def list_customers(
        self,
        *,
        attendant: Attendant,
        limit: int,
        offset: int,
        search: str | None = None,
    ) -> list[Customer]:
        shops = await self.available_shops(attendant)
        if not shops:
            return []
        return await self.customer_repository.list(
            business_ids=[shop.uuid for shop in shops],
            limit=limit,
            offset=offset,
            search=search,
        )

    async def update_customer(
        self,
        customer_id: UUID,
        payload: CustomerUpdate,
        *,
        attendant: Attendant,
    ) -> Customer:
        customer = await self.get_customer(customer_id, attendant=attendant)
        update_data = payload.model_dump(exclude_unset=True, exclude={"properties"})

        new_id_number = update_data.get("id_number")
        if new_id_number and new_id_number != customer.id_number:
            existing = await self.customer_repository.get_by_id_number(
                business_id=customer.business_id, id_number=new_id_number
            )
            if existing is not None:
                raise ConflictError(
                    "A customer with this ID number already exists in this shop."
                )

        for field, value in update_data.items():
            setattr(customer, field, value)
        if payload.properties is not None:
            customer.properties.update(payload.properties)
        customer.properties["updated_by_attendant"] = str(attendant.uuid)
        return await self.customer_repository.update(customer)

    async def delete_customer(
        self, customer_id: UUID, *, attendant: Attendant
    ) -> None:
        if attendant.role != AttendantRole.ADMIN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only administrators can delete customers.")
        customer = await self.get_customer(customer_id, attendant=attendant)
        customer.properties["deleted_at"] = datetime.now(UTC).isoformat()
        customer.properties["deleted_by"] = str(attendant.uuid)
        await self.customer_repository.delete(customer)

    async def _ensure_shop_access(
        self, shop_id: UUID, attendant: Attendant
    ) -> Shop:
        shop = await self.shop_repository.get(shop_id)
        if shop is None:
            raise NotFoundError("Shop not found.")
        if shop.owner_uuid != self._owner_id_for(attendant):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this shop.",
            )
        return shop

    @staticmethod
    def _owner_id_for(attendant: Attendant) -> UUID:
        if attendant.role == AttendantRole.ADMIN:
            return attendant.uuid
        created_by = attendant.properties.get("created_by")
        try:
            return UUID(str(created_by))
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This attendant is not assigned to a shop owner.",
            ) from None

from uuid import UUID
from datetime import UTC, datetime
from fastapi import HTTPException, status

from app.core.exceptions import ConflictError, NotFoundError
from app.models.attendant import Attendant, AttendantRole
from app.models.item import Item
from app.repositories.item_repository import ItemRepository
from app.schemas.item import ItemCreate, ItemUpdate
from app.services.shop_service import ShopService


class ItemService:
    def __init__(
        self, item_repository: ItemRepository, shop_service: ShopService
    ) -> None:
        self.item_repository = item_repository
        self.shop_service = shop_service

    async def list_items(
        self, shop_id: UUID, *, attendant: Attendant, limit: int, offset: int
    ) -> list[Item]:
        await self.shop_service.get_shop(shop_id, attendant=attendant)
        return await self.item_repository.list_by_shop(
            shop_id, limit=limit, offset=offset
        )

    async def list_all_items(
        self,
        *,
        attendant: Attendant,
        search: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Item]:
        shops = await self.shop_service.list_shops(attendant=attendant)
        if not shops:
            return []
        return await self.item_repository.list_by_shops(
            [shop.uuid for shop in shops],
            search=search,
            limit=limit,
            offset=offset,
        )

    async def create_item(
        self, payload: ItemCreate, *, attendant: Attendant
    ) -> Item:
        await self.shop_service.get_shop(payload.shop_uuid, attendant=attendant)
        existing = await self.item_repository.get_by_shop_and_name(
            shop_id=payload.shop_uuid, name=payload.name
        )
        if existing is not None:
            raise ConflictError("A product with this name already exists in the shop.")
        data = payload.model_dump()
        properties = dict(data.pop("properties"))
        properties["created_by_attendant"] = str(attendant.uuid)
        return await self.item_repository.create(
            Item(
                **data,
                properties=properties,
                attendant_uuid=attendant.uuid,
            )
        )

    async def get_item(self, item_id: UUID, *, attendant: Attendant) -> Item:
        item = await self.item_repository.get(item_id)
        if item is None:
            raise NotFoundError("Product not found.")
        await self.shop_service.get_shop(item.shop_uuid, attendant=attendant)
        return item

    async def update_item(
        self,
        item_id: UUID,
        payload: ItemUpdate,
        *,
        attendant: Attendant,
    ) -> Item:
        item = await self.get_item(item_id, attendant=attendant)
        data = payload.model_dump(exclude_unset=True, exclude={"properties"})
        new_name = data.get("name")
        if new_name and new_name.casefold() != item.name.casefold():
            existing = await self.item_repository.get_by_shop_and_name(
                shop_id=item.shop_uuid, name=new_name
            )
            if existing is not None:
                raise ConflictError(
                    "A product with this name already exists in the shop."
                )
        for field, value in data.items():
            setattr(item, field, value)
        if payload.properties is not None:
            item.properties.update(payload.properties)
        item.properties["updated_by_attendant"] = str(attendant.uuid)
        return await self.item_repository.update(item)

    async def delete_item(self, item_id: UUID, *, attendant: Attendant) -> None:
        if attendant.role != AttendantRole.ADMIN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only administrators can delete products.")
        item = await self.get_item(item_id, attendant=attendant)
        item.properties["deleted_at"] = datetime.now(UTC).isoformat()
        item.properties["deleted_by"] = str(attendant.uuid)
        await self.item_repository.delete(item)

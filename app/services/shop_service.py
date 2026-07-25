from uuid import UUID

from fastapi import HTTPException, status

from app.core.exceptions import ConflictError, NotFoundError
from app.models.attendant import Attendant, AttendantRole
from app.models.shop import Shop
from app.repositories.shop_repository import ShopRepository
from app.schemas.shop import ShopCreate, ShopUpdate


class ShopService:
    def __init__(self, shop_repository: ShopRepository) -> None:
        self.shop_repository = shop_repository

    async def create_shop(self, payload: ShopCreate, *, attendant: Attendant) -> Shop:
        self._ensure_admin(attendant)
        owned_shops = await self.shop_repository.list_by_owner(attendant.uuid)
        if owned_shops:
            raise ConflictError(
                "This account already has a shop. Only one shop is allowed."
            )
        existing = await self.shop_repository.get_by_owner_and_name(
            owner_id=attendant.uuid, name=payload.name
        )
        if existing is not None:
            raise ConflictError("You already have a shop with this name.")
        return await self.shop_repository.create(
            Shop(owner_uuid=attendant.uuid, **payload.model_dump())
        )

    async def list_shops(self, *, attendant: Attendant) -> list[Shop]:
        return await self.shop_repository.list_by_owner(self.owner_id_for(attendant))

    async def get_shop(self, shop_id: UUID, *, attendant: Attendant) -> Shop:
        shop = await self.shop_repository.get(shop_id)
        if shop is None:
            raise NotFoundError("Shop not found.")
        if shop.owner_uuid != self.owner_id_for(attendant):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this shop.",
            )
        return shop

    async def update_shop(
        self, shop_id: UUID, payload: ShopUpdate, *, attendant: Attendant
    ) -> Shop:
        self._ensure_admin(attendant)
        shop = await self.get_shop(shop_id, attendant=attendant)
        data = payload.model_dump(exclude_unset=True, exclude={"properties"})
        new_name = data.get("name")
        if new_name and new_name.casefold() != shop.name.casefold():
            existing = await self.shop_repository.get_by_owner_and_name(
                owner_id=attendant.uuid, name=new_name
            )
            if existing is not None:
                raise ConflictError("You already have a shop with this name.")
        for field, value in data.items():
            setattr(shop, field, value)
        if payload.properties is not None:
            shop.properties.update(payload.properties)
        return await self.shop_repository.update(shop)

    async def delete_shop(self, shop_id: UUID, *, attendant: Attendant) -> None:
        self._ensure_admin(attendant)
        shop = await self.get_shop(shop_id, attendant=attendant)
        await self.shop_repository.delete(shop)

    @staticmethod
    def owner_id_for(attendant: Attendant) -> UUID:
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

    @staticmethod
    def _ensure_admin(attendant: Attendant) -> None:
        if attendant.role != AttendantRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only administrators can manage shops.",
            )

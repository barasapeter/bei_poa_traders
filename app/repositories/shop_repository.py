from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.shop import Shop


class ShopRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, shop_id: UUID) -> Shop | None:
        return await self.session.get(Shop, shop_id)

    async def create(self, shop: Shop) -> Shop:
        self.session.add(shop)
        await self.session.commit()
        await self.session.refresh(shop)
        return shop

    async def get_by_owner_and_name(
        self, *, owner_id: UUID, name: str
    ) -> Shop | None:
        result = await self.session.execute(
            select(Shop).where(
                Shop.owner_uuid == owner_id,
                Shop.name.ilike(name),
            )
        )
        return result.scalar_one_or_none()

    async def list_by_owner(self, owner_id: UUID) -> list[Shop]:
        result = await self.session.execute(
            select(Shop).where(Shop.owner_uuid == owner_id).order_by(Shop.name)
        )
        return list(result.scalars())

    async def update(self, shop: Shop) -> Shop:
        await self.session.commit()
        await self.session.refresh(shop)
        return shop

    async def delete(self, shop: Shop) -> None:
        await self.session.delete(shop)
        await self.session.commit()

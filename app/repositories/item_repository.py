from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.item import Item


class ItemRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get(self, item_id: UUID, *, for_update: bool = False) -> Item | None:
        statement = (
            select(Item)
            .where(Item.uuid == item_id, ~Item.properties.has_key("deleted_at"))  # noqa: E711
            .options(selectinload(Item.attendant))
        )
        if for_update:
            statement = statement.with_for_update()
        result = await self.session.execute(statement)
        return result.scalar_one_or_none()

    async def create(self, item: Item) -> Item:
        self.session.add(item)
        await self.session.commit()
        return await self.get(item.uuid)  # type: ignore[return-value]

    async def get_by_shop_and_name(
        self, *, shop_id: UUID, name: str
    ) -> Item | None:
        result = await self.session.execute(
            select(Item).where(
                Item.shop_uuid == shop_id,
                Item.name.ilike(name),
                ~Item.properties.has_key("deleted_at"),  # noqa: E711
            )
        )
        return result.scalar_one_or_none()

    async def list_by_shop(
        self, shop_id: UUID, *, limit: int = 100, offset: int = 0
    ) -> list[Item]:
        result = await self.session.execute(
            select(Item)
            .where(Item.shop_uuid == shop_id, ~Item.properties.has_key("deleted_at"))  # noqa: E711
            .options(selectinload(Item.attendant))
            .order_by(Item.name)
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars())

    async def list_by_shops(
        self,
        shop_ids: list[UUID],
        *,
        search: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Item]:
        statement = (
            select(Item)
            .where(Item.shop_uuid.in_(shop_ids), ~Item.properties.has_key("deleted_at"))  # noqa: E711
            .options(selectinload(Item.attendant))
        )
        if search:
            statement = statement.where(Item.name.ilike(f"%{search.strip()}%"))
        result = await self.session.execute(
            statement.order_by(Item.name, Item.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars())

    async def update(self, item: Item) -> Item:
        await self.session.commit()
        return await self.get(item.uuid)  # type: ignore[return-value]

    async def delete(self, item: Item) -> None:
        await self.session.commit()

    async def get_deleted(self, item_id: UUID) -> Item | None:
        result = await self.session.execute(
            select(Item).where(Item.uuid == item_id, Item.properties.has_key("deleted_at"))  # noqa: E711
        )
        return result.scalar_one_or_none()

    async def list_deleted(self, shop_ids: list[UUID] | None = None) -> list[Item]:
        statement = select(Item).where(Item.properties.has_key("deleted_at"))  # noqa: E711
        if shop_ids is not None:
            statement = statement.where(Item.shop_uuid.in_(shop_ids))
        result = await self.session.execute(
            statement.order_by(Item.updated_at.desc())
        )
        return list(result.scalars())

    async def permanently_delete(self, item: Item) -> None:
        await self.session.delete(item)
        await self.session.commit()

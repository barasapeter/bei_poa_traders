from sqlalchemy.ext.asyncio import AsyncEngine

from app.database.base import Base
from app.database.session import engine
from app.models import user


async def init_db(db_engine: AsyncEngine = engine) -> None:
    """Create tables for local experiments; use Alembic migrations in real environments."""
    _ = user
    async with db_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

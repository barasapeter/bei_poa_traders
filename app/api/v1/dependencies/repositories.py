from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.session import get_db_session
from app.repositories.attendant_repository import AttendantRepository


def get_attendant_repository(
    session: AsyncSession = Depends(get_db_session),
) -> AttendantRepository:
    return AttendantRepository(session)

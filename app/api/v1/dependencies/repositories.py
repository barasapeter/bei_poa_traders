from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.session import get_db_session
from app.repositories.attendant_repository import AttendantRepository
from app.repositories.audit_repository import AuditRepository
from app.repositories.customer_repository import CustomerRepository
from app.repositories.dashboard_repository import DashboardRepository
from app.repositories.item_repository import ItemRepository
from app.repositories.order_repository import OrderRepository
from app.repositories.shop_repository import ShopRepository


def get_attendant_repository(
    session: AsyncSession = Depends(get_db_session),
) -> AttendantRepository:
    return AttendantRepository(session)


def get_audit_repository(session: AsyncSession = Depends(get_db_session)) -> AuditRepository:
    return AuditRepository(session)


def get_customer_repository(
    session: AsyncSession = Depends(get_db_session),
) -> CustomerRepository:
    return CustomerRepository(session)


def get_shop_repository(
    session: AsyncSession = Depends(get_db_session),
) -> ShopRepository:
    return ShopRepository(session)


def get_dashboard_repository(
    session: AsyncSession = Depends(get_db_session),
) -> DashboardRepository:
    return DashboardRepository(session)


def get_item_repository(
    session: AsyncSession = Depends(get_db_session),
) -> ItemRepository:
    return ItemRepository(session)


def get_order_repository(
    session: AsyncSession = Depends(get_db_session),
) -> OrderRepository:
    return OrderRepository(session)

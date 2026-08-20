from fastapi import Depends

from app.api.v1.dependencies.repositories import (
    get_attendant_repository,
    get_audit_repository,
    get_customer_repository,
    get_dashboard_repository,
    get_item_repository,
    get_order_repository,
    get_shop_repository,
)
from app.repositories.attendant_repository import AttendantRepository
from app.repositories.audit_repository import AuditRepository
from app.repositories.customer_repository import CustomerRepository
from app.repositories.dashboard_repository import DashboardRepository
from app.repositories.item_repository import ItemRepository
from app.repositories.order_repository import OrderRepository
from app.repositories.shop_repository import ShopRepository
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService
from app.services.cashier_service import CashierService
from app.services.customer_service import CustomerService
from app.services.dashboard_service import DashboardService
from app.services.item_service import ItemService
from app.services.order_service import OrderService
from app.services.shop_service import ShopService


def get_attendant_service(
    attendant_repository: AttendantRepository = Depends(get_attendant_repository),
) -> AttendantService:
    return AttendantService(attendant_repository)


def get_cashier_service(
    attendant_repository: AttendantRepository = Depends(get_attendant_repository),
) -> CashierService:
    return CashierService(attendant_repository)


def get_customer_service(
    customer_repository: CustomerRepository = Depends(get_customer_repository),
    shop_repository: ShopRepository = Depends(get_shop_repository),
) -> CustomerService:
    return CustomerService(customer_repository, shop_repository)


def get_shop_service(
    shop_repository: ShopRepository = Depends(get_shop_repository),
) -> ShopService:
    return ShopService(shop_repository)


def get_audit_service(
    audit_repository: AuditRepository = Depends(get_audit_repository),
    shop_service: ShopService = Depends(get_shop_service),
) -> AuditService:
    return AuditService(audit_repository, shop_service)


def get_dashboard_service(
    dashboard_repository: DashboardRepository = Depends(get_dashboard_repository),
    shop_service: ShopService = Depends(get_shop_service),
) -> DashboardService:
    return DashboardService(dashboard_repository, shop_service)


def get_item_service(
    item_repository: ItemRepository = Depends(get_item_repository),
    shop_service: ShopService = Depends(get_shop_service),
) -> ItemService:
    return ItemService(item_repository, shop_service)


def get_order_service(
    order_repository: OrderRepository = Depends(get_order_repository),
    customer_repository: CustomerRepository = Depends(get_customer_repository),
    item_repository: ItemRepository = Depends(get_item_repository),
    shop_service: ShopService = Depends(get_shop_service),
) -> OrderService:
    return OrderService(
        order_repository,
        customer_repository,
        item_repository,
        shop_service,
    )

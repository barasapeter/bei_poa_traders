from fastapi import APIRouter

from app.api.v1.endpoints import (
    attendants,
    audit,
    auth,
    cashiers,
    customers,
    health,
    items,
    orders,
    shops,
    trash,
)

router = APIRouter()
router.include_router(health.router, tags=["health"])
router.include_router(attendants.router, prefix="/attendants", tags=["attendants"])
router.include_router(cashiers.router, prefix="/cashiers", tags=["cashiers"])
router.include_router(customers.router, prefix="/customers", tags=["customers"])
router.include_router(shops.router, prefix="/shops", tags=["shops"])
router.include_router(items.router, prefix="/items", tags=["items"])
router.include_router(orders.router, prefix="/orders", tags=["orders"])
router.include_router(auth.router, prefix="/auth", tags=["auth"])
router.include_router(trash.router, prefix="/trash", tags=["trash"])
router.include_router(audit.router, prefix="/audit", tags=["audit"])

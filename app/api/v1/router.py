from fastapi import APIRouter

from app.api.v1.endpoints import attendants, health

router = APIRouter()
router.include_router(health.router, tags=["health"])
router.include_router(attendants.router, prefix="/attendants", tags=["attendants"])

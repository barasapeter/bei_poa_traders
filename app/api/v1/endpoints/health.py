from fastapi import APIRouter

from app.core.config import settings
from app.schemas.health import HealthCheck

router = APIRouter()


@router.get("/health", response_model=HealthCheck)
async def health_check() -> HealthCheck:
    return HealthCheck(status="ok", app=settings.app_name, environment=settings.app_env)

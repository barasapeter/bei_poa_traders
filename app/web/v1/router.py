from fastapi import APIRouter

from app.web.v1.endpoints import private, public

router = APIRouter()
router.include_router(public.router, tags=["public"])
router.include_router(private.router, tags=["private"])

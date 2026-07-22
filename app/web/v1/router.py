from fastapi import APIRouter

from app.web.v1.endpoints import public

router = APIRouter()
router.include_router(public.router, tags=["public"])

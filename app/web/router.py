from fastapi import APIRouter

from app.web.v1.router import router as web_v1_router

api_router = APIRouter()
api_router.include_router(web_v1_router)

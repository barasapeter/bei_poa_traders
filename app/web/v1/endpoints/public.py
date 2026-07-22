from fastapi import APIRouter, Request

from app import templates

router = APIRouter()


@router.get("/")
async def index(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="login.html",
    )


@router.get("/register")
async def register(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="create_admin.html",
    )

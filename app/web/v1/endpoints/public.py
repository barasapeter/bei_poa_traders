from fastapi import APIRouter, Request

from app import templates

router = APIRouter()


@router.get("/")
async def index(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={
            "name": "App"
        }
    )


from fastapi import APIRouter, Request

from app import templates

router = APIRouter()


@router.get("/dashboard")
async def dashboard(request: Request):
    return templates.TemplateResponse(
        request=request, name="dashboard.html", context={"role": "cashier"}
    )

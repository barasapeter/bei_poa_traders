from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import templates
from app.api.v1.dependencies.services import get_attendant_service
from app.services.attendant_service import AttendantService

router = APIRouter()


async def ensure_login(request: Request, service: AttendantService):
    try:
        attendant = await service.get_authenticated_attendant(request=request)
    except StarletteHTTPException:
        return None

    return attendant


@router.get("/dashboard")
async def dashboard(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")

    return templates.TemplateResponse(
        request=request,
        name="dashboard.html",
        context={
            "role": attendant.role,
            "attendant": attendant,
        },
    )


@router.get("/logout")
async def logout(
    request: Request, service: AttendantService = Depends(get_attendant_service)
):
    service.logout_attendant(request=request)
    return templates.TemplateResponse(
        request=request,
        name="login.html",
    )

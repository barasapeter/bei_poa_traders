from fastapi import APIRouter, Depends, Request
from fastapi.responses import RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import templates
from app.api.v1.dependencies.services import get_attendant_service
from app.models.attendant import AttendantRole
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

    if attendant.role == AttendantRole.CASHIER:
        if attendant.properties.get("account") == "inactive":
            return RedirectResponse(url="/update/profile")

    return templates.TemplateResponse(
        request=request,
        name="dashboard.html",
        context={
            "role": attendant.role.value,
            "attendant": attendant,
            "avatar_image_url": attendant.avatar_image_url
        },
    )


@router.get("/update/profile")
async def update_profile(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")

    title = "Update Profile"
    subtitle = "Change your details to match the latest updates"
    if attendant.properties.get("account") == "inactive":
        title = "Activate Account"
        subtitle = (
            "You have logged in with a temporary password. Please update your password."
        )

    return templates.TemplateResponse(
        request=request,
        name="update_profile.html",
        context={
            "attendant": attendant,
            "tit;e": title,
            "subtitle": subtitle,
            "existing_properties": attendant.properties,
        },
    )


@router.get("/cashiers")
async def cashiers(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")

    if attendant.role != AttendantRole.ADMIN:
        return RedirectResponse(url="/dashboard", status_code=403)

    return templates.TemplateResponse(
        request=request,
        name="cashiers.html",
        context={
            "role": attendant.role.value,
            "attendant": attendant.uuid,
        },
    )


@router.get("/cashiers/create")
async def cashiers_create(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")

    if attendant.role != AttendantRole.ADMIN:
        return RedirectResponse(url="/dashboard", status_code=403)

    return templates.TemplateResponse(
        request=request,
        name="create_cashier.html",
        context={
            "role": attendant.role.value,
            "admin_uuid": str(attendant.uuid),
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

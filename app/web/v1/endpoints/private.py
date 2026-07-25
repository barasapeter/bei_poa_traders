from fastapi import APIRouter, Depends, Request
from fastapi.responses import RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import templates
from app.api.v1.dependencies.services import (
    get_attendant_service,
    get_customer_service,
    get_dashboard_service,
    get_shop_service,
)
from app.models.attendant import AttendantRole
from app.services.attendant_service import AttendantService
from app.services.customer_service import CustomerService
from app.services.dashboard_service import DashboardService
from app.services.shop_service import ShopService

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
    dashboard_service: DashboardService = Depends(get_dashboard_service),
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")

    if attendant.role == AttendantRole.CASHIER:
        if attendant.properties.get("account") == "inactive":
            return RedirectResponse(url="/update/profile")

    dashboard_data = await dashboard_service.get_dashboard(attendant=attendant)
    return templates.TemplateResponse(
        request=request,
        name="dashboard.html",
        context={
            "role": attendant.role.value,
            "attendant": attendant,
            "avatar_image_url": attendant.avatar_image_url,
            **dashboard_data,
        },
    )


@router.get("/shops")
async def shops(
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
    shop_service: ShopService = Depends(get_shop_service),
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return RedirectResponse(url="/")
    available_shops = await shop_service.list_shops(attendant=attendant)
    return templates.TemplateResponse(
        request=request,
        name="shops.html",
        context={
            "role": attendant.role.value,
            "attendant": attendant,
            "shops": available_shops,
        },
    )


@router.get("/orders")
async def orders(
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return RedirectResponse(url="/")
    return templates.TemplateResponse(
        request=request,
        name="orders.html",
        context={"role": attendant.role.value, "attendant": attendant},
    )


@router.get("/products")
async def products(
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return RedirectResponse(url="/")
    return templates.TemplateResponse(
        request=request,
        name="products.html",
        context={"role": attendant.role.value, "attendant": attendant},
    )


@router.get("/products/create")
async def products_create(
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
    shop_service: ShopService = Depends(get_shop_service),
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return RedirectResponse(url="/")
    available_shops = await shop_service.list_shops(attendant=attendant)
    return templates.TemplateResponse(
        request=request,
        name="create_product.html",
        context={
            "role": attendant.role.value,
            "attendant": attendant,
            "shops": available_shops,
        },
    )


@router.get("/orders/create")
async def orders_create(
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
    shop_service: ShopService = Depends(get_shop_service),
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return RedirectResponse(url="/")
    available_shops = await shop_service.list_shops(attendant=attendant)
    return templates.TemplateResponse(
        request=request,
        name="create_order.html",
        context={
            "role": attendant.role.value,
            "attendant": attendant,
            "shops": available_shops,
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
            "attendant": attendant,
        },
    )


@router.get("/customers")
async def customers(
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return RedirectResponse(url="/")
    return templates.TemplateResponse(
        request=request,
        name="customers.html",
        context={"role": attendant.role.value, "attendant": attendant},
    )


@router.get("/customers/create")
async def customers_create(
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
    customer_service: CustomerService = Depends(get_customer_service),
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return RedirectResponse(url="/")
    shops = await customer_service.available_shops(attendant)
    return templates.TemplateResponse(
        request=request,
        name="create_customer.html",
        context={
            "role": attendant.role.value,
            "attendant": attendant,
            "shops": shops,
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

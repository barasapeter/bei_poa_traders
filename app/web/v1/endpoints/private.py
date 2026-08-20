from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import RedirectResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import templates
from app.api.v1.dependencies.services import (
    get_attendant_service,
    get_audit_service,
    get_customer_service,
    get_dashboard_service,
    get_order_service,
    get_shop_service,
)
from app.models.attendant import AttendantRole
from app.core.timezone import now_eat
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService
from app.services.customer_service import CustomerService
from app.services.dashboard_service import DashboardService
from app.services.order_service import OrderService
from app.services.shop_service import ShopService

router = APIRouter()


async def ensure_login(
    request: Request,
    service: AttendantService,
    *,
    allow_inactive: bool = False,
):
    try:
        attendant = await service.get_authenticated_attendant(
            request=request,
            allow_inactive=allow_inactive,
        )
    except StarletteHTTPException:
        return None

    return attendant


@router.get("/dashboard")
async def dashboard(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
    dashboard_service: DashboardService = Depends(get_dashboard_service),
):
    attendant = await ensure_login(
        request=request, service=service, allow_inactive=True
    )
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


async def _order_page_context(
    request: Request,
    order_id,
    attendant_service: AttendantService,
    order_service: OrderService,
):
    attendant = await ensure_login(request=request, service=attendant_service)
    if attendant is None:
        return None, RedirectResponse(url="/")
    order = await order_service.get_order(order_id, attendant=attendant)
    return {
        "role": attendant.role.value,
        "attendant": attendant,
        "order": order,
    }, None


@router.get("/orders/{order_id}/receipt", name="order_receipt")
async def order_receipt(
    order_id: UUID,
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
    order_service: OrderService = Depends(get_order_service),
):
    context, redirect = await _order_page_context(
        request, order_id, attendant_service, order_service
    )
    if redirect:
        return redirect
    return templates.TemplateResponse(request=request, name="order_receipt.html", context=context)


@router.get("/orders/{order_id}/details", name="order_details")
async def order_details(
    order_id: UUID,
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
    order_service: OrderService = Depends(get_order_service),
):
    context, redirect = await _order_page_context(
        request, order_id, attendant_service, order_service
    )
    if redirect:
        return redirect
    return templates.TemplateResponse(request=request, name="order_details.html", context=context)


@router.get("/orders/{order_id}/qr.svg", name="order_qr")
async def order_qr(
    order_id: UUID,
    request: Request,
    attendant_service: AttendantService = Depends(get_attendant_service),
    order_service: OrderService = Depends(get_order_service),
):
    context, redirect = await _order_page_context(
        request, order_id, attendant_service, order_service
    )
    if redirect:
        return redirect
    import qrcode
    import qrcode.image.svg

    details_url = str(request.url_for("order_details", order_id=str(order_id)))
    image = qrcode.make(details_url, image_factory=qrcode.image.svg.SvgPathImage, border=2)
    return Response(content=image.to_string(), media_type="image/svg+xml")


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
    attendant = await ensure_login(
        request=request, service=service, allow_inactive=True
    )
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
            "role": attendant.role.value,
            "attendant": attendant,
            "title": title,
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


@router.get("/trash")
async def trash(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")
    if attendant.role != AttendantRole.ADMIN:
        return RedirectResponse(url="/dashboard", status_code=403)
    try:
        service.require_elevated_session(request=request)
    except StarletteHTTPException:
        return RedirectResponse(url="/dashboard?elevation=required", status_code=303)
    return templates.TemplateResponse(request=request, name="trash.html", context={"role": attendant.role.value, "attendant": attendant})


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
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
    audit: AuditService = Depends(get_audit_service),
):
    attendant = await service.get_session_attendant(request=request)
    if attendant is not None:
        business_uuid = await audit.primary_business_uuid(attendant)
        if business_uuid:
            await audit.record(
                actor=attendant,
                business_uuid=business_uuid,
                action="session.logout",
                entity_type="session",
                entity_uuid=attendant.uuid,
                entity_name=attendant.name,
                description=f"{attendant.name} signed out",
            )
    service.logout_attendant(request=request)
    return templates.TemplateResponse(
        request=request,
        name="login.html",
    )


@router.get("/audit")
async def audit_trail(
    request: Request, service: AttendantService = Depends(get_attendant_service)
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")
    if attendant.role != AttendantRole.ADMIN:
        return RedirectResponse(url="/dashboard", status_code=403)
    return templates.TemplateResponse(
        request=request,
        name="audit.html",
        context={"role": attendant.role.value, "attendant": attendant},
    )


@router.get("/audit/print")
async def print_audit_trail(
    request: Request,
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    entity_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    service: AttendantService = Depends(get_attendant_service),
    audit: AuditService = Depends(get_audit_service),
):
    attendant = await ensure_login(request=request, service=service)
    if attendant is None:
        return RedirectResponse(url="/")
    if attendant.role != AttendantRole.ADMIN:
        return RedirectResponse(url="/dashboard", status_code=403)
    events = await audit.list_events(
        actor=attendant,
        limit=5000,
        offset=0,
        action=None,
        entity_type=entity_type,
        actor_uuid=None,
        search=search,
        date_from=date_from,
        date_to=date_to,
    )
    shops = await audit.shop_service.list_shops(attendant=attendant)
    return templates.TemplateResponse(
        request=request,
        name="audit_print.html",
        context={
            "events": events,
            "business": shops[0] if shops else None,
            "date_from": date_from,
            "date_to": date_to,
            "generated_at": now_eat(),
            "entity_type": entity_type,
            "search": search,
        },
    )

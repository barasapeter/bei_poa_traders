from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import templates
from app.api.v1.dependencies.services import get_attendant_service
from app.services.attendant_service import AttendantService

router = APIRouter()


@router.get("/")
async def index(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    try:
        await service.get_authenticated_attendant(request=request)
        return RedirectResponse(
            url="/dashboard",
            status_code=status.HTTP_303_SEE_OTHER,
        )
    except StarletteHTTPException as exc:
        if exc.status_code != status.HTTP_401_UNAUTHORIZED:
            raise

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

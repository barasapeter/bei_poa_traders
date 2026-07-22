from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import templates
from app.api.v1.dependencies.services import get_attendant_service
from app.services.attendant_service import AttendantService

router = APIRouter()


@router.get("/dashboard")
async def dashboard(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    try:
        attendant = await service.get_authenticated_attendant(request=request)
    except StarletteHTTPException as exc:
        if exc.status_code == status.HTTP_401_UNAUTHORIZED:
            return RedirectResponse(
                url="/",
                status_code=status.HTTP_303_SEE_OTHER,
            )

        # Do not hide unrelated HTTP errors.
        raise

    return templates.TemplateResponse(
        request=request,
        name="dashboard.html",
        context={
            "role": attendant.role,
            "attendant": attendant,
        },
    )

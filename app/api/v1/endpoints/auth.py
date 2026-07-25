from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel

from app.api.v1.dependencies.services import get_attendant_service
from app.schemas.attendant import ElevationRequest
from app.services.attendant_service import AttendantService

router = APIRouter()

SESSION_EXPIRY_MINUTES = 30


class LoginRequest(BaseModel):
    id_number: str
    password: str


class LoginResponse(BaseModel):
    status: str = "Accepted"
    attendant: str


@router.post(
    "",
    response_model=LoginResponse,
    status_code=status.HTTP_200_OK,
)
async def login_attendant(
    login_data: LoginRequest,
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
) -> LoginResponse:
    attendant = await service.login_attendant(
        request=request,
        id_number=login_data.id_number,
        password=login_data.password,
    )

    return LoginResponse(attendant=attendant.name)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout_attendant(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
) -> None:
    service.logout_attendant(request=request)


@router.post("/elevate", status_code=status.HTTP_204_NO_CONTENT)
async def elevate_session(
    payload: ElevationRequest,
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
) -> None:
    await service.elevate_session(
        request=request,
        password=payload.password.get_secret_value(),
    )

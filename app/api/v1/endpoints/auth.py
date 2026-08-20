from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel

from app.api.v1.dependencies.services import get_attendant_service, get_audit_service
from app.schemas.attendant import ElevationRequest
from app.services.attendant_service import AttendantService
from app.services.audit_service import AuditService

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
    audit: AuditService = Depends(get_audit_service),
) -> LoginResponse:
    attendant = await service.login_attendant(
        request=request,
        id_number=login_data.id_number,
        password=login_data.password,
    )

    business_uuid = await audit.primary_business_uuid(attendant)
    if business_uuid:
        await audit.record(actor=attendant, business_uuid=business_uuid, action="session.login", entity_type="session", entity_uuid=attendant.uuid, entity_name=attendant.name, description=f"{attendant.name} signed in")
    return LoginResponse(attendant=attendant.name)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout_attendant(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    attendant = await service.get_session_attendant(request=request)
    if attendant is not None:
        business_uuid = await audit.primary_business_uuid(attendant)
        if business_uuid:
            await audit.record(actor=attendant, business_uuid=business_uuid, action="session.logout", entity_type="session", entity_uuid=attendant.uuid, entity_name=attendant.name, description=f"{attendant.name} signed out")
    service.logout_attendant(request=request)


@router.post("/elevate", status_code=status.HTTP_204_NO_CONTENT)
async def elevate_session(
    payload: ElevationRequest,
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
    audit: AuditService = Depends(get_audit_service),
) -> None:
    await service.elevate_session(
        request=request,
        password=payload.password.get_secret_value(),
    )
    attendant = await service.get_authenticated_attendant(request=request)
    business_uuid = await audit.primary_business_uuid(attendant)
    if business_uuid:
        await audit.record(actor=attendant, business_uuid=business_uuid, action="session.elevated", entity_type="session", entity_uuid=attendant.uuid, entity_name=attendant.name, description=f"{attendant.name} authorized a protected action")

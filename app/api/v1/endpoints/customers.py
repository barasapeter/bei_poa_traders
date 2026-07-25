from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status

from app.api.v1.dependencies.services import (
    get_attendant_service,
    get_customer_service,
)
from app.schemas.customer import CustomerCreate, CustomerRead, CustomerUpdate
from app.services.attendant_service import AttendantService
from app.services.customer_service import CustomerService

router = APIRouter()


async def authenticated_attendant(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    return await service.get_authenticated_attendant(request=request)


@router.post("", response_model=CustomerRead, status_code=status.HTTP_201_CREATED)
async def create_customer(
    payload: CustomerCreate,
    attendant=Depends(authenticated_attendant),
    service: CustomerService = Depends(get_customer_service),
) -> CustomerRead:
    return await service.create_customer(payload, attendant=attendant)


@router.get("", response_model=list[CustomerRead])
async def list_customers(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    search: str | None = Query(default=None, max_length=255),
    attendant=Depends(authenticated_attendant),
    service: CustomerService = Depends(get_customer_service),
) -> list[CustomerRead]:
    return await service.list_customers(
        attendant=attendant, limit=limit, offset=offset, search=search
    )


@router.get("/{customer_id}", response_model=CustomerRead)
async def get_customer(
    customer_id: UUID,
    attendant=Depends(authenticated_attendant),
    service: CustomerService = Depends(get_customer_service),
) -> CustomerRead:
    return await service.get_customer(customer_id, attendant=attendant)


@router.patch("/{customer_id}", response_model=CustomerRead)
async def update_customer(
    customer_id: UUID,
    payload: CustomerUpdate,
    attendant=Depends(authenticated_attendant),
    service: CustomerService = Depends(get_customer_service),
) -> CustomerRead:
    return await service.update_customer(customer_id, payload, attendant=attendant)


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_customer(
    customer_id: UUID,
    request: Request,
    attendant=Depends(authenticated_attendant),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: CustomerService = Depends(get_customer_service),
) -> None:
    attendant_service.require_elevated_session(request=request)
    await service.delete_customer(customer_id, attendant=attendant)

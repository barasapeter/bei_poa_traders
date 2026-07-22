from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.api.v1.dependencies.services import get_attendant_service
from app.schemas.attendant import AttendantCreate, AttendantRead, AttendantUpdate
from app.services.attendant_service import AttendantService

router = APIRouter()


@router.post("", response_model=AttendantRead, status_code=status.HTTP_201_CREATED)
async def create_attendant(
    payload: AttendantCreate,
    service: AttendantService = Depends(get_attendant_service),
) -> AttendantRead:
    return await service.create_attendant(payload)


@router.get("", response_model=list[AttendantRead])
async def list_attendants(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    service: AttendantService = Depends(get_attendant_service),
) -> list[AttendantRead]:
    return await service.list_attendants(limit=limit, offset=offset)


@router.get("/{attendant_id}", response_model=AttendantRead)
async def get_attendant(
    attendant_id: UUID,
    service: AttendantService = Depends(get_attendant_service),
) -> AttendantRead:
    return await service.get_attendant(attendant_id)


@router.patch("/{attendant_id}", response_model=AttendantRead)
async def update_attendant(
    attendant_id: UUID,
    payload: AttendantUpdate,
    service: AttendantService = Depends(get_attendant_service),
) -> AttendantRead:
    return await service.update_attendant(attendant_id, payload)


@router.delete("/{attendant_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendant(
    attendant_id: UUID,
    service: AttendantService = Depends(get_attendant_service),
) -> None:
    await service.delete_attendant(attendant_id)

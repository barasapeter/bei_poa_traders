from uuid import UUID

from fastapi import APIRouter, Depends, Request, status

from app.api.v1.dependencies.services import get_attendant_service, get_shop_service
from app.schemas.shop import ShopCreate, ShopRead, ShopUpdate
from app.services.attendant_service import AttendantService
from app.services.shop_service import ShopService

router = APIRouter()


async def authenticated_attendant(
    request: Request,
    service: AttendantService = Depends(get_attendant_service),
):
    return await service.get_authenticated_attendant(request=request)


@router.post("", response_model=ShopRead, status_code=status.HTTP_201_CREATED)
async def create_shop(
    payload: ShopCreate,
    attendant=Depends(authenticated_attendant),
    service: ShopService = Depends(get_shop_service),
) -> ShopRead:
    return await service.create_shop(payload, attendant=attendant)


@router.get("", response_model=list[ShopRead])
async def list_shops(
    attendant=Depends(authenticated_attendant),
    service: ShopService = Depends(get_shop_service),
) -> list[ShopRead]:
    return await service.list_shops(attendant=attendant)


@router.get("/{shop_id}", response_model=ShopRead)
async def get_shop(
    shop_id: UUID,
    attendant=Depends(authenticated_attendant),
    service: ShopService = Depends(get_shop_service),
) -> ShopRead:
    return await service.get_shop(shop_id, attendant=attendant)


@router.patch("/{shop_id}", response_model=ShopRead)
async def update_shop(
    shop_id: UUID,
    payload: ShopUpdate,
    attendant=Depends(authenticated_attendant),
    service: ShopService = Depends(get_shop_service),
) -> ShopRead:
    return await service.update_shop(shop_id, payload, attendant=attendant)


@router.delete("/{shop_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shop(
    shop_id: UUID,
    request: Request,
    attendant=Depends(authenticated_attendant),
    attendant_service: AttendantService = Depends(get_attendant_service),
    service: ShopService = Depends(get_shop_service),
) -> None:
    attendant_service.require_elevated_session(request=request)
    await service.delete_shop(shop_id, attendant=attendant)

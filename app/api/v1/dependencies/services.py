from fastapi import Depends

from app.api.v1.dependencies.repositories import get_attendant_repository
from app.repositories.attendant_repository import AttendantRepository
from app.services.attendant_service import AttendantService


def get_attendant_service(
    attendant_repository: AttendantRepository = Depends(get_attendant_repository),
) -> AttendantService:
    return AttendantService(attendant_repository)

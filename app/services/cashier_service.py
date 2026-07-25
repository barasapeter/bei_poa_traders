from uuid import UUID

from fastapi import HTTPException, status

from app.core.exceptions import NotFoundError
from app.models.attendant import Attendant, AttendantRole
from app.repositories.attendant_repository import AttendantRepository
from app.schemas.attendant import CashierRead


class CashierService:
    def __init__(self, attendant_repository: AttendantRepository) -> None:
        self.attendant_repository = attendant_repository

    async def list_cashiers(self, *, administrator: Attendant) -> list[CashierRead]:
        self._ensure_admin(administrator)
        cashiers = await self.attendant_repository.list_cashiers_by_owner(
            administrator.uuid
        )
        return [self._serialize(cashier) for cashier in cashiers]

    async def update_status(
        self,
        cashier_id: UUID,
        account_status: str,
        *,
        administrator: Attendant,
    ) -> CashierRead:
        self._ensure_admin(administrator)
        cashier = await self.attendant_repository.get(cashier_id)
        if (
            cashier is None
            or cashier.role != AttendantRole.CASHIER
            or cashier.properties.get("created_by") != str(administrator.uuid)
        ):
            raise NotFoundError("Cashier not found.")
        if account_status == "disabled":
            current_status = cashier.properties.get("account", "active")
            if current_status != "disabled":
                cashier.properties["status_before_disabled"] = current_status
            cashier.properties["account"] = "disabled"
        else:
            previous_status = cashier.properties.pop(
                "status_before_disabled", "active"
            )
            cashier.properties["account"] = (
                previous_status
                if previous_status in {"active", "inactive"}
                else "active"
            )
        cashier.properties["status_changed_by"] = str(administrator.uuid)
        updated = await self.attendant_repository.update(cashier)
        return self._serialize(updated)

    @staticmethod
    def _ensure_admin(attendant: Attendant) -> None:
        if attendant.role != AttendantRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only administrators can manage cashiers.",
            )

    @staticmethod
    def _serialize(cashier: Attendant) -> CashierRead:
        contacts = cashier.properties.get("contacts") or {}
        return CashierRead(
            uuid=cashier.uuid,
            name=cashier.name,
            id_number=cashier.id_number,
            avatar_image_url=cashier.avatar_image_url,
            status=cashier.properties.get("account", "active"),
            main_phone=contacts.get("main_phone"),
            other_phone=contacts.get("other_phone"),
            created_at=cashier.created_at,
            updated_at=cashier.updated_at,
        )

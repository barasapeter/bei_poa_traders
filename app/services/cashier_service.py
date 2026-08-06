import secrets
import string
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException, status

from app.core.exceptions import NotFoundError
from app.core.security import hash_password
from app.models.attendant import Attendant, AttendantRole
from app.repositories.attendant_repository import AttendantRepository
from app.schemas.attendant import CashierRead


class CashierService:
    def __init__(self, attendant_repository: AttendantRepository) -> None:
        self.attendant_repository = attendant_repository

    async def list_cashiers(
        self,
        *,
        administrator: Attendant,
        limit: int = 100,
        offset: int = 0,
        account_status: str | None = None,
    ) -> list[CashierRead]:
        self._ensure_admin(administrator)
        cashiers = await self.attendant_repository.list_cashiers_by_owner(
            administrator.uuid,
            limit=limit,
            offset=offset,
            account_status=account_status,
        )
        return [self._serialize(cashier) for cashier in cashiers]

    async def summary(self, *, administrator: Attendant) -> dict[str, int]:
        self._ensure_admin(administrator)
        cashiers = await self.attendant_repository.list_cashiers_by_owner(
            administrator.uuid, limit=10000, offset=0
        )
        counts = {"total": len(cashiers), "active": 0, "inactive": 0, "disabled": 0}
        for cashier in cashiers:
            account = cashier.properties.get("account", "active")
            if account in counts:
                counts[account] += 1
        return counts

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

    async def reset_password(
        self,
        cashier_id: UUID,
        *,
        administrator: Attendant,
    ) -> CashierRead:
        self._ensure_admin(administrator)
        cashier = await self._owned_cashier(cashier_id, administrator=administrator)
        temporary_password = self._generate_temporary_password()
        cashier.hashed_password = hash_password(temporary_password)
        cashier.properties["account"] = "inactive"
        cashier.properties["temporary_password"] = temporary_password
        cashier.properties["password_reset_by"] = str(administrator.uuid)
        cashier.properties.pop("status_before_disabled", None)
        updated = await self.attendant_repository.update(cashier)
        return self._serialize(updated)

    async def delete_cashier(self, cashier_id: UUID, *, administrator: Attendant) -> None:
        self._ensure_admin(administrator)
        cashier = await self._owned_cashier(cashier_id, administrator=administrator)
        cashier.properties["status_before_deleted"] = cashier.properties.get(
            "account", "active"
        )
        cashier.properties["deleted_at"] = datetime.now(UTC).isoformat()
        cashier.properties["deleted_by"] = str(administrator.uuid)
        cashier.properties["account"] = "disabled"
        await self.attendant_repository.delete(cashier)

    async def _owned_cashier(
        self,
        cashier_id: UUID,
        *,
        administrator: Attendant,
    ) -> Attendant:
        cashier = await self.attendant_repository.get(cashier_id)
        if (
            cashier is None
            or cashier.role != AttendantRole.CASHIER
            or cashier.properties.get("created_by") != str(administrator.uuid)
        ):
            raise NotFoundError("Cashier not found.")
        return cashier

    @staticmethod
    def _generate_temporary_password(length: int = 12) -> str:
        alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
        while True:
            password = "".join(secrets.choice(alphabet) for _ in range(length))
            if (
                any(char.islower() for char in password)
                and any(char.isupper() for char in password)
                and any(char.isdigit() for char in password)
                and any(char in "!@#$%^&*" for char in password)
            ):
                return password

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
            temporary_password=(
                cashier.properties.get("temporary_password")
                if cashier.properties.get("account") == "inactive"
                else None
            ),
            created_at=cashier.created_at,
            updated_at=cashier.updated_at,
        )

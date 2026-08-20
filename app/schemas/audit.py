from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.schemas.types import EastAfricaDateTime


class AuditEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    uuid: UUID
    business_uuid: UUID
    actor_uuid: UUID
    actor_name: str
    actor_role: str
    action: str
    entity_type: str
    entity_uuid: UUID | None
    entity_name: str | None
    description: str
    details: dict[str, Any]
    created_at: EastAfricaDateTime

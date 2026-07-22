from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.attendant import AttendantRole


class AttendantBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    id_number: str = Field(min_length=1, max_length=64)
    id_image_url: str | None = Field(default=None, max_length=2048)
    avatar_image_url: str | None = Field(default=None, max_length=2048)
    role: AttendantRole = AttendantRole.CASHIER
    properties: dict[str, Any] = Field(default_factory=dict)


class AttendantCreate(AttendantBase):
    pass


class AttendantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    id_number: str | None = Field(default=None, min_length=1, max_length=64)
    id_image_url: str | None = Field(default=None, max_length=2048)
    avatar_image_url: str | None = Field(default=None, max_length=2048)
    role: AttendantRole | None = None
    properties: dict[str, Any] | None = None


class AttendantRead(AttendantBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    updated_at: datetime

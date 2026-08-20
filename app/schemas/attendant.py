# app/schemas/attendant.py
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr

from app.models.attendant import AttendantRole
from app.schemas.types import EastAfricaDateTime


class AttendantBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    id_number: str = Field(min_length=8, max_length=8)
    id_image_url: str | None = Field(default=None, max_length=2048)
    avatar_image_url: str | None = Field(default=None, max_length=2048)
    role: AttendantRole = AttendantRole.ADMIN
    properties: dict[str, Any] = Field(default_factory=dict)


class AttendantCreate(AttendantBase):
    password: SecretStr = Field(min_length=8, max_length=128)


class AttendantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    password: SecretStr | None = Field(default=None, min_length=8, max_length=128)
    id_number: str | None = Field(default=None, min_length=8, max_length=8)
    id_image_data: str | None = Field(
        default=None, description="Base64 encoded ID image"
    )
    avatar_image_data: str | None = Field(
        default=None, description="Base64 encoded avatar image"
    )
    role: AttendantRole | None = None
    properties: dict[str, Any] | None = None


class AttendantRead(AttendantBase):
    model_config = ConfigDict(from_attributes=True)

    uuid: UUID
    created_at: EastAfricaDateTime
    updated_at: EastAfricaDateTime


class AttendantLogin(BaseModel):
    id_number: str = Field(min_length=8, max_length=8)
    password: SecretStr = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    id_number: str
    password: str


class LoginResponse(BaseModel):
    status: str = "Accepted"
    attendant: str


class CashierRead(BaseModel):
    uuid: UUID
    name: str
    id_number: str
    avatar_image_url: str | None
    status: str
    main_phone: str | None = None
    other_phone: str | None = None
    temporary_password: str | None = None
    created_at: EastAfricaDateTime
    updated_at: EastAfricaDateTime


class CashierStatusUpdate(BaseModel):
    status: Literal["active", "disabled"]


class ElevationRequest(BaseModel):
    password: SecretStr = Field(min_length=8, max_length=128)

from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.types import EastAfricaDateTime


class CustomerBase(BaseModel):
    business_id: UUID
    name: str = Field(min_length=1, max_length=255)
    id_number: str | None = Field(default=None, max_length=64)
    business_name: str | None = Field(default=None, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    properties: dict[str, Any] = Field(default_factory=dict)

    @field_validator("name", "id_number", "business_name", "location", mode="before")
    @classmethod
    def normalize_text(cls, value: Any) -> Any:
        if not isinstance(value, str):
            return value
        normalized = value.strip()
        return normalized or None


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    id_number: str | None = Field(default=None, max_length=64)
    business_name: str | None = Field(default=None, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    properties: dict[str, Any] | None = None

    @field_validator("name", "id_number", "business_name", "location", mode="before")
    @classmethod
    def normalize_text(cls, value: Any) -> Any:
        if not isinstance(value, str):
            return value
        normalized = value.strip()
        return normalized or None


class CustomerRead(CustomerBase):
    model_config = ConfigDict(from_attributes=True)

    uuid: UUID
    created_at: EastAfricaDateTime
    updated_at: EastAfricaDateTime


class CustomerShopRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    uuid: UUID
    name: str
    location: str | None

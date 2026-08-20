from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.types import EastAfricaDateTime


class ShopBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    properties: dict[str, Any] = Field(default_factory=dict)

    @field_validator("name", "location", mode="before")
    @classmethod
    def normalize_text(cls, value: Any) -> Any:
        if not isinstance(value, str):
            return value
        normalized = value.strip()
        return normalized or None


class ShopCreate(ShopBase):
    pass


class ShopUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    properties: dict[str, Any] | None = None


class ShopRead(ShopBase):
    model_config = ConfigDict(from_attributes=True)

    uuid: UUID
    owner_uuid: UUID
    created_at: EastAfricaDateTime
    updated_at: EastAfricaDateTime

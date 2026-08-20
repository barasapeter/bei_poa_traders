from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.models.order import OrderStage
from app.schemas.types import EastAfricaDateTime


class OrderLineCreate(BaseModel):
    item_uuid: UUID
    quantity: int = Field(gt=0)


class OrderCreate(BaseModel):
    customer_uuid: UUID
    lines: list[OrderLineCreate] = Field(min_length=1, max_length=100)
    notes: str | None = Field(default=None, max_length=1000)
    delivery_details: dict[str, Any] = Field(default_factory=dict)

    @field_validator("notes", mode="before")
    @classmethod
    def normalize_notes(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip() or None
        return value


class OrderStageUpdate(BaseModel):
    stage: OrderStage
    recorded_amount: Decimal | None = Field(
        default=None, ge=0, decimal_places=2
    )
    payment_note: str | None = Field(default=None, max_length=255)


class OrderLineRead(BaseModel):
    item_uuid: UUID
    item_name: str
    unit: str
    price_at_order: Decimal
    quantity: int
    total_cost: Decimal
    item_description: str | None = None
    item_properties: dict[str, Any] = Field(default_factory=dict)


class OrderRead(BaseModel):
    uuid: UUID
    customer_uuid: UUID
    customer_name: str
    customer_id_number: str | None = None
    customer_business_name: str | None = None
    customer_location: str | None = None
    customer_properties: dict[str, Any] = Field(default_factory=dict)
    shop_uuid: UUID
    shop_name: str
    shop_location: str | None = None
    shop_properties: dict[str, Any] = Field(default_factory=dict)
    attendant_uuid: UUID
    attendant_name: str
    attendant_role: str
    stage: OrderStage
    status: str
    total: Decimal
    lines: list[OrderLineRead]
    properties: dict[str, Any]
    created_at: EastAfricaDateTime
    updated_at: EastAfricaDateTime

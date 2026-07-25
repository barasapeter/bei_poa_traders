"""create inventory and orders

Revision ID: 202607250004
Revises: 202607250003
Create Date: 2026-07-25 00:30:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "202607250004"
down_revision: str | None = "202607250003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def properties_column() -> sa.Column:
    return sa.Column(
        "properties",
        postgresql.JSONB(astext_type=sa.Text()),
        server_default=sa.text("'{}'::jsonb"),
        nullable=False,
    )


def upgrade() -> None:
    order_stage = postgresql.ENUM(
        "PLACED", "PAID", "SHIPPED", name="order_stage", create_type=False
    )
    order_stage.create(op.get_bind(), checkfirst=True)

    op.create_table(
        "items",
        sa.Column("shop_uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("attendant_uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("unit", sa.String(length=64), nullable=False),
        sa.Column("price", sa.Numeric(14, 2), nullable=False),
        sa.Column("stock", sa.Numeric(14, 3), nullable=False),
        properties_column(),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["shop_uuid"], ["shops.uuid"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["attendant_uuid"], ["attendants.uuid"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("uuid"),
    )
    op.create_index("ix_items_shop_uuid", "items", ["shop_uuid"])
    op.create_index("ix_items_attendant_uuid", "items", ["attendant_uuid"])
    op.create_index("ix_items_shop_name", "items", ["shop_uuid", "name"])

    op.create_table(
        "orders",
        sa.Column("customer_uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("attendant_uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("basket_uuid", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("stage", order_stage, nullable=False),
        sa.Column("status", sa.String(length=64), nullable=False),
        properties_column(),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["customer_uuid"], ["customers.uuid"], ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["attendant_uuid"], ["attendants.uuid"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("uuid"),
        sa.UniqueConstraint("basket_uuid"),
    )
    op.create_index("ix_orders_customer_uuid", "orders", ["customer_uuid"])
    op.create_index("ix_orders_attendant_uuid", "orders", ["attendant_uuid"])
    op.create_index("ix_orders_basket_uuid", "orders", ["basket_uuid"])
    op.create_index("ix_orders_stage", "orders", ["stage"])
    op.create_index("ix_orders_status", "orders", ["status"])

    op.create_table(
        "baskets",
        sa.Column("order_uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("item_uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("price_at_order", sa.Numeric(14, 2), nullable=False),
        sa.Column("quantity", sa.Numeric(14, 3), nullable=False),
        sa.Column("total_cost", sa.Numeric(14, 2), nullable=False),
        properties_column(),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["order_uuid"], ["orders.uuid"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["item_uuid"], ["items.uuid"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("uuid"),
        sa.UniqueConstraint(
            "order_uuid", "item_uuid", name="uq_baskets_order_uuid_item_uuid"
        ),
    )
    op.create_index("ix_baskets_order_uuid", "baskets", ["order_uuid"])
    op.create_index("ix_baskets_item_uuid", "baskets", ["item_uuid"])
    op.create_foreign_key(
        "fk_orders_basket_uuid",
        "orders",
        "baskets",
        ["basket_uuid"],
        ["uuid"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_orders_basket_uuid", "orders", type_="foreignkey")
    op.drop_table("baskets")
    op.drop_table("orders")
    op.drop_table("items")
    sa.Enum(name="order_stage").drop(op.get_bind(), checkfirst=True)

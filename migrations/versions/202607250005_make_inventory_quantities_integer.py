"""make inventory quantities integer

Revision ID: 202607250005
Revises: 202607250004
Create Date: 2026-07-25 05:00:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "202607250005"
down_revision: str | None = "202607250004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column(
        "items",
        "stock",
        existing_type=sa.Numeric(14, 3),
        type_=sa.Integer(),
        postgresql_using="stock::integer",
        existing_nullable=False,
    )
    op.alter_column(
        "baskets",
        "quantity",
        existing_type=sa.Numeric(14, 3),
        type_=sa.Integer(),
        postgresql_using="quantity::integer",
        existing_nullable=False,
    )
    op.create_check_constraint("ck_items_stock_nonnegative", "items", "stock >= 0")
    op.create_check_constraint(
        "ck_baskets_quantity_positive", "baskets", "quantity > 0"
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_baskets_quantity_positive", "baskets", type_="check"
    )
    op.drop_constraint("ck_items_stock_nonnegative", "items", type_="check")
    op.alter_column(
        "baskets",
        "quantity",
        existing_type=sa.Integer(),
        type_=sa.Numeric(14, 3),
        postgresql_using="quantity::numeric(14, 3)",
        existing_nullable=False,
    )
    op.alter_column(
        "items",
        "stock",
        existing_type=sa.Integer(),
        type_=sa.Numeric(14, 3),
        postgresql_using="stock::numeric(14, 3)",
        existing_nullable=False,
    )

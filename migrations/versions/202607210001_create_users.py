"""create attendants

Revision ID: 202607210001
Revises:
Create Date: 2026-07-21 00:00:00.000000
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "202607210001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "attendants",
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("id_number", sa.String(length=64), nullable=False),
        sa.Column("id_image_url", sa.String(length=2048), nullable=True),
        sa.Column("avatar_image_url", sa.String(length=2048), nullable=True),
        sa.Column(
            "role", sa.Enum("ADMIN", "CASHIER", name="attendant_role"), nullable=False
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_attendants_id_number"), "attendants", ["id_number"], unique=True
    )
    op.create_index("ix_attendants_role", "attendants", ["role"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_attendants_role", table_name="attendants")
    op.drop_index(op.f("ix_attendants_id_number"), table_name="attendants")
    op.drop_table("attendants")

"""create shops and customers

Revision ID: 202607250003
Revises: 202607210002
Create Date: 2026-07-25 00:00:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "202607250003"
down_revision: str | None = "202607210002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Bring the original attendant migration in line with the current ORM model.
    op.alter_column("attendants", "id", new_column_name="uuid")
    op.add_column(
        "attendants",
        sa.Column(
            "hashed_password",
            sa.String(length=255),
            server_default="",
            nullable=False,
        ),
    )
    op.alter_column("attendants", "hashed_password", server_default=None)

    op.create_table(
        "shops",
        sa.Column("owner_uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("location", sa.String(length=255), nullable=True),
        sa.Column(
            "properties",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["owner_uuid"], ["attendants.uuid"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("uuid"),
    )
    op.create_index("ix_shops_owner_uuid", "shops", ["owner_uuid"], unique=False)

    op.create_table(
        "customers",
        sa.Column("business_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("id_number", sa.String(length=64), nullable=True),
        sa.Column("business_name", sa.String(length=255), nullable=True),
        sa.Column("location", sa.String(length=255), nullable=True),
        sa.Column(
            "properties",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("uuid", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["business_id"], ["shops.uuid"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("uuid"),
    )
    op.create_index(
        "ix_customers_business_id", "customers", ["business_id"], unique=False
    )
    op.create_index(
        op.f("ix_customers_business_name"),
        "customers",
        ["business_name"],
        unique=False,
    )
    op.create_index(
        op.f("ix_customers_id_number"), "customers", ["id_number"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_customers_id_number"), table_name="customers")
    op.drop_index(op.f("ix_customers_business_name"), table_name="customers")
    op.drop_index("ix_customers_business_id", table_name="customers")
    op.drop_table("customers")
    op.drop_index("ix_shops_owner_uuid", table_name="shops")
    op.drop_table("shops")
    op.drop_column("attendants", "hashed_password")
    op.alter_column("attendants", "uuid", new_column_name="id")

"""Add dashboard_layouts column to user_appearance_preferences.

Revision ID: c2d9a4e17b03
Revises: 1bc9c9a81d1a
Create Date: 2026-12-12 18:45:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "c2d9a4e17b03"
down_revision = "1bc9c9a81d1a"
branch_labels = None
depends_on = None


def upgrade() -> None:
    json_type = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")
    op.add_column(
        "user_appearance_preferences",
        sa.Column(
            "dashboard_layouts",
            json_type,
            nullable=False,
            server_default=sa.text("'{}'"),
        ),
    )


def downgrade() -> None:
    op.drop_column("user_appearance_preferences", "dashboard_layouts")

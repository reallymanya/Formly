"""Add rating icon style.

Revision ID: 20260813_03
Revises: 20260813_02
Create Date: 2026-08-13
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20260813_03"
down_revision: str | None = "20260813_02"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "questions",
        sa.Column(
            "rating_icon",
            sa.Enum(
                "STAR",
                "HEART",
                "SMILEY",
                "THUMBS_UP",
                "CROWN",
                "TROPHY",
                "LIGHTNING",
                name="ratingicon",
                native_enum=False,
            ),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("questions", "rating_icon")

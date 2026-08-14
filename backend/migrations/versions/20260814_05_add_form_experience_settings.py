"""Add form theme and thank-you settings.

Revision ID: 20260814_05
Revises: 20260813_04
Create Date: 2026-08-14
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20260814_05"
down_revision: str | None = "20260813_04"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "forms",
        sa.Column(
            "theme_background_color",
            sa.String(length=7),
            nullable=False,
            server_default="#f6f1e8",
        ),
    )
    op.add_column(
        "forms",
        sa.Column(
            "theme_text_color",
            sa.String(length=7),
            nullable=False,
            server_default="#17211d",
        ),
    )
    op.add_column(
        "forms",
        sa.Column(
            "theme_accent_color",
            sa.String(length=7),
            nullable=False,
            server_default="#ff725e",
        ),
    )
    op.add_column(
        "forms",
        sa.Column(
            "theme_button_color",
            sa.String(length=7),
            nullable=False,
            server_default="#17211d",
        ),
    )
    op.add_column(
        "forms",
        sa.Column(
            "thank_you_heading",
            sa.String(length=120),
            nullable=False,
            server_default="Thank you for sharing.",
        ),
    )
    op.add_column(
        "forms",
        sa.Column(
            "thank_you_description",
            sa.Text(),
            nullable=False,
            server_default="Your response has been submitted successfully.",
        ),
    )
    op.add_column("forms", sa.Column("thank_you_button_label", sa.String(length=60), nullable=True))
    op.add_column("forms", sa.Column("thank_you_button_url", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("forms", "thank_you_button_url")
    op.drop_column("forms", "thank_you_button_label")
    op.drop_column("forms", "thank_you_description")
    op.drop_column("forms", "thank_you_heading")
    op.drop_column("forms", "theme_button_color")
    op.drop_column("forms", "theme_accent_color")
    op.drop_column("forms", "theme_text_color")
    op.drop_column("forms", "theme_background_color")

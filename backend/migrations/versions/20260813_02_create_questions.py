"""Create questions table.

Revision ID: 20260813_02
Revises: 20260813_01
Create Date: 2026-08-13
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20260813_02"
down_revision: str | None = "20260813_01"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "questions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("form_id", sa.String(length=36), nullable=False),
        sa.Column(
            "type",
            sa.Enum(
                "SHORT_TEXT",
                "LONG_TEXT",
                "MULTIPLE_CHOICE",
                "DROPDOWN",
                "EMAIL",
                "NUMBER",
                "YES_NO",
                "RATING",
                name="questiontype",
                native_enum=False,
            ),
            nullable=False,
        ),
        sa.Column("prompt", sa.String(length=240), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column("required", sa.Boolean(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("choices", sa.JSON(), nullable=True),
        sa.Column("rating_max", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["form_id"], ["forms.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_questions_form_id", "questions", ["form_id"], unique=False)
    op.create_index(
        "ix_questions_form_position", "questions", ["form_id", "position"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_questions_form_position", table_name="questions")
    op.drop_index("ix_questions_form_id", table_name="questions")
    op.drop_table("questions")

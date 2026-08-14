from datetime import UTC, datetime
from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import uuid4

from sqlalchemy import DateTime, Enum, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.question import Question
    from app.models.submission import Submission


def utc_now() -> datetime:
    return datetime.now(UTC)


class FormStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


class Form(Base):
    __tablename__ = "forms"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[FormStatus] = mapped_column(
        Enum(FormStatus, native_enum=False, length=20),
        nullable=False,
        default=FormStatus.DRAFT,
        index=True,
    )
    public_id: Mapped[str | None] = mapped_column(String(24), unique=True, nullable=True)
    response_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    theme_background_color: Mapped[str] = mapped_column(
        String(7), nullable=False, default="#f6f1e8"
    )
    theme_text_color: Mapped[str] = mapped_column(
        String(7), nullable=False, default="#17211d"
    )
    theme_accent_color: Mapped[str] = mapped_column(
        String(7), nullable=False, default="#ff725e"
    )
    theme_button_color: Mapped[str] = mapped_column(
        String(7), nullable=False, default="#17211d"
    )
    thank_you_heading: Mapped[str] = mapped_column(
        String(120), nullable=False, default="Thank you for sharing."
    )
    thank_you_description: Mapped[str] = mapped_column(
        Text, nullable=False, default="Your response has been submitted successfully."
    )
    thank_you_button_label: Mapped[str | None] = mapped_column(String(60), nullable=True)
    thank_you_button_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )
    questions: Mapped[list["Question"]] = relationship(
        back_populates="form",
        cascade="all, delete-orphan",
        order_by="Question.position",
    )
    submissions: Mapped[list["Submission"]] = relationship(
        back_populates="form",
        cascade="all, delete-orphan",
    )

    @property
    def share_path(self) -> str | None:
        return f"/f/{self.public_id}" if self.status == FormStatus.PUBLISHED else None

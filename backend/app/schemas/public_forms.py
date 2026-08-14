from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.models.question import QuestionType, RatingIcon


class PublicQuestionResponse(BaseModel):
    id: str
    type: QuestionType
    prompt: str
    description: str | None
    required: bool
    position: int
    choices: list[str] | None
    rating_max: int | None
    rating_icon: RatingIcon | None


class PublicFormResponse(BaseModel):
    public_id: str
    title: str
    theme_background_color: str
    theme_text_color: str
    theme_accent_color: str
    theme_button_color: str
    thank_you_heading: str
    thank_you_description: str
    thank_you_button_label: str | None
    thank_you_button_url: str | None
    questions: list[PublicQuestionResponse]


class AnswerInput(BaseModel):
    question_id: str
    value: Any


class SubmissionCreate(BaseModel):
    answers: list[AnswerInput] = Field(default_factory=list)


class SubmissionCreated(BaseModel):
    id: str
    submitted_at: datetime
    answered_count: int

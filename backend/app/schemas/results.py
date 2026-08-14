from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.models.question import QuestionType, RatingIcon


class ResponseListItem(BaseModel):
    id: str
    submitted_at: datetime
    answered_count: int


class ResponseAnswer(BaseModel):
    question_id: str
    question: str
    type: QuestionType
    position: int
    value: Any | None


class ResponseDetail(BaseModel):
    id: str
    form_id: str
    submitted_at: datetime
    answers: list[ResponseAnswer]


class SummaryBucket(BaseModel):
    label: str
    count: int
    percentage: float


class QuestionSummary(BaseModel):
    question_id: str
    question: str
    type: QuestionType
    position: int
    rating_max: int | None
    rating_icon: RatingIcon | None
    answered_count: int
    unanswered_count: int
    average: float | None
    buckets: list[SummaryBucket] | None


class ResultsSummary(BaseModel):
    form_id: str
    title: str
    total_responses: int
    questions: list[QuestionSummary]

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.question import QuestionType, RatingIcon


class QuestionFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prompt: str = Field(min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=500)
    required: bool = False

    @field_validator("prompt")
    @classmethod
    def prompt_must_not_be_blank(cls, value: str) -> str:
        prompt = value.strip()
        if not prompt:
            raise ValueError("Prompt cannot be blank")
        return prompt

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        description = value.strip()
        return description or None


class ShortTextQuestionCreate(QuestionFields):
    type: Literal[QuestionType.SHORT_TEXT]


class LongTextQuestionCreate(QuestionFields):
    type: Literal[QuestionType.LONG_TEXT]


class EmailQuestionCreate(QuestionFields):
    type: Literal[QuestionType.EMAIL]


class NumberQuestionCreate(QuestionFields):
    type: Literal[QuestionType.NUMBER]


class YesNoQuestionCreate(QuestionFields):
    type: Literal[QuestionType.YES_NO]


class ChoiceQuestionFields(QuestionFields):
    choices: list[str] = Field(min_length=2, max_length=50)

    @field_validator("choices")
    @classmethod
    def validate_choices(cls, values: list[str]) -> list[str]:
        choices = [choice.strip() for choice in values]
        if any(not choice or len(choice) > 120 for choice in choices):
            raise ValueError("Choices must contain between 1 and 120 characters")
        if len({choice.casefold() for choice in choices}) != len(choices):
            raise ValueError("Choices must be unique")
        return choices


class MultipleChoiceQuestionCreate(ChoiceQuestionFields):
    type: Literal[QuestionType.MULTIPLE_CHOICE]


class DropdownQuestionCreate(ChoiceQuestionFields):
    type: Literal[QuestionType.DROPDOWN]


class RatingQuestionCreate(QuestionFields):
    type: Literal[QuestionType.RATING]
    rating_max: Literal[5, 10] = 5
    rating_icon: RatingIcon = RatingIcon.STAR


QuestionCreate = Annotated[
    ShortTextQuestionCreate
    | LongTextQuestionCreate
    | MultipleChoiceQuestionCreate
    | DropdownQuestionCreate
    | EmailQuestionCreate
    | NumberQuestionCreate
    | YesNoQuestionCreate
    | RatingQuestionCreate,
    Field(discriminator="type"),
]


class QuestionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: QuestionType | None = None
    prompt: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=500)
    required: bool | None = None
    choices: list[str] | None = None
    rating_max: int | None = None
    rating_icon: RatingIcon | None = None

    @field_validator("prompt")
    @classmethod
    def prompt_must_not_be_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        prompt = value.strip()
        if not prompt:
            raise ValueError("Prompt cannot be blank")
        return prompt

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        description = value.strip()
        return description or None


class QuestionOrderUpdate(BaseModel):
    question_ids: list[str] = Field(min_length=1)


class QuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    form_id: str
    type: QuestionType
    prompt: str
    description: str | None
    required: bool
    position: int
    choices: list[str] | None
    rating_max: int | None
    rating_icon: RatingIcon | None
    created_at: datetime
    updated_at: datetime

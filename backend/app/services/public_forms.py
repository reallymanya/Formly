import re
from dataclasses import dataclass
from typing import Any

from sqlalchemy.orm import Session

from app.models.form import Form
from app.models.question import Question, QuestionType
from app.models.submission import Answer, Submission
from app.repositories.forms import FormRepository
from app.repositories.questions import QuestionRepository
from app.repositories.submissions import SubmissionRepository
from app.schemas.public_forms import SubmissionCreate

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


class PublicFormNotFoundError(Exception):
    """Raised when a public ID does not point to a published form."""


@dataclass(frozen=True)
class AnswerValidationError:
    question_id: str
    message: str


class InvalidSubmissionError(Exception):
    def __init__(self, errors: list[AnswerValidationError]) -> None:
        self.errors = errors
        super().__init__("The submission contains invalid answers")


class PublicFormService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.forms = FormRepository(db)
        self.questions = QuestionRepository(db)
        self.submissions = SubmissionRepository(db)

    def get_public_form(self, public_id: str) -> tuple[Form, list[Question]]:
        form = self.forms.get_published_by_public_id(public_id)
        if form is None:
            raise PublicFormNotFoundError(public_id)
        return form, self.questions.list_for_form(form.id)

    def submit(self, public_id: str, payload: SubmissionCreate) -> Submission:
        form, questions = self.get_public_form(public_id)
        answers_by_id: dict[str, Any] = {}
        duplicate_ids: set[str] = set()
        for answer in payload.answers:
            if answer.question_id in answers_by_id:
                duplicate_ids.add(answer.question_id)
            answers_by_id[answer.question_id] = answer.value

        question_by_id = {question.id: question for question in questions}
        errors = [
            AnswerValidationError(question_id, "Answer was provided more than once")
            for question_id in sorted(duplicate_ids)
        ]
        errors.extend(
            AnswerValidationError(question_id, "Question does not belong to this form")
            for question_id in answers_by_id
            if question_id not in question_by_id
        )

        normalized_answers: dict[str, Any] = {}
        for question in questions:
            value = answers_by_id.get(question.id)
            normalized, message = self._validate_answer(question, value)
            if message:
                errors.append(AnswerValidationError(question.id, message))
            elif normalized is not None:
                normalized_answers[question.id] = normalized

        if errors:
            raise InvalidSubmissionError(errors)

        submission = self.submissions.add(Submission(form_id=form.id))
        for question_id, value in normalized_answers.items():
            self.submissions.add_answer(
                Answer(
                    submission_id=submission.id,
                    question_id=question_id,
                    value=value,
                )
            )
        form.response_count += 1
        self.db.commit()
        self.db.refresh(submission)
        return submission

    @staticmethod
    def _validate_answer(question: Question, value: Any) -> tuple[Any | None, str | None]:
        if value is None or (isinstance(value, str) and not value.strip()):
            if question.required:
                return None, "This question is required"
            return None, None

        if question.type in {QuestionType.SHORT_TEXT, QuestionType.LONG_TEXT}:
            if not isinstance(value, str):
                return None, "Answer must be text"
            normalized = value.strip()
            if len(normalized) > 5000:
                return None, "Answer must be 5000 characters or fewer"
            return normalized, None

        if question.type == QuestionType.EMAIL:
            if not isinstance(value, str) or not EMAIL_PATTERN.fullmatch(value.strip()):
                return None, "Enter a valid email address"
            return value.strip(), None

        if question.type == QuestionType.NUMBER:
            if isinstance(value, bool):
                return None, "Enter a valid number"
            try:
                number = float(value)
            except (TypeError, ValueError):
                return None, "Enter a valid number"
            return int(number) if number.is_integer() else number, None

        if question.type in {QuestionType.MULTIPLE_CHOICE, QuestionType.DROPDOWN}:
            if not isinstance(value, str) or value not in (question.choices or []):
                return None, "Choose one of the available options"
            return value, None

        if question.type == QuestionType.YES_NO:
            if value not in {"Yes", "No"}:
                return None, "Choose Yes or No"
            return value, None

        if question.type == QuestionType.RATING:
            if isinstance(value, bool) or not isinstance(value, int):
                return None, "Choose a rating"
            if value < 1 or value > (question.rating_max or 5):
                return None, f"Rating must be between 1 and {question.rating_max or 5}"
            return value, None

        return None, "Unsupported question type"

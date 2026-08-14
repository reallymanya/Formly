import csv
import io
from collections import Counter
from typing import Any

from sqlalchemy.orm import Session

from app.models.question import Question, QuestionType
from app.models.submission import Submission
from app.repositories.questions import QuestionRepository
from app.repositories.submissions import SubmissionRepository
from app.schemas.results import QuestionSummary, ResultsSummary, SummaryBucket
from app.services.forms import FormService


class SubmissionNotFoundError(Exception):
    """Raised when a response does not belong to the requested form."""


class ResultsService:
    def __init__(self, db: Session) -> None:
        self.forms = FormService(db)
        self.questions = QuestionRepository(db)
        self.submissions = SubmissionRepository(db)

    def list_responses(self, form_id: str) -> list[Submission]:
        self.forms.get_form(form_id)
        return self.submissions.list_for_form(form_id)

    def get_response(self, form_id: str, submission_id: str) -> Submission:
        self.forms.get_form(form_id)
        submission = self.submissions.get_for_form(form_id, submission_id)
        if submission is None:
            raise SubmissionNotFoundError(submission_id)
        return submission

    def export_csv(self, form_id: str) -> tuple[str, str]:
        form = self.forms.get_form(form_id)
        questions = self.questions.list_for_form(form_id)
        responses = self.submissions.list_for_form(form_id)
        output = io.StringIO(newline="")
        writer = csv.writer(output)
        writer.writerow(
            ["response_id", "submitted_at", *[question.prompt for question in questions]]
        )
        for response in responses:
            values = {answer.question_id: answer.value for answer in response.answers}
            writer.writerow(
                [
                    response.id,
                    response.created_at.isoformat(),
                    *[self._safe_csv_value(values.get(question.id)) for question in questions],
                ]
            )
        filename = "".join(
            character.lower() if character.isalnum() else "-" for character in form.title
        ).strip("-")
        return output.getvalue(), f"{filename or 'form'}-responses.csv"

    def summary(self, form_id: str) -> ResultsSummary:
        form = self.forms.get_form(form_id)
        questions = self.questions.list_for_form(form_id)
        responses = self.submissions.list_for_form(form_id)
        answers = self.submissions.answers_for_form(form_id)
        values_by_question: dict[str, list[Any]] = {question.id: [] for question in questions}
        for answer in answers:
            values_by_question.setdefault(answer.question_id, []).append(answer.value)

        return ResultsSummary(
            form_id=form.id,
            title=form.title,
            total_responses=len(responses),
            questions=[
                self._question_summary(
                    question,
                    values_by_question.get(question.id, []),
                    len(responses),
                )
                for question in questions
            ],
        )

    @staticmethod
    def _question_summary(
        question: Question,
        values: list[Any],
        total_responses: int,
    ) -> QuestionSummary:
        buckets: list[SummaryBucket] | None = None
        average: float | None = None
        if question.type in {
            QuestionType.MULTIPLE_CHOICE,
            QuestionType.DROPDOWN,
            QuestionType.YES_NO,
            QuestionType.RATING,
        }:
            labels = ResultsService._bucket_labels(question)
            counts = Counter(str(value) for value in values)
            buckets = [
                SummaryBucket(
                    label=label,
                    count=counts[label],
                    percentage=round((counts[label] / len(values)) * 100, 1) if values else 0,
                )
                for label in labels
            ]
        if question.type in {QuestionType.RATING, QuestionType.NUMBER} and values:
            average = round(sum(float(value) for value in values) / len(values), 2)

        return QuestionSummary(
            question_id=question.id,
            question=question.prompt,
            type=question.type,
            position=question.position,
            rating_max=question.rating_max,
            rating_icon=question.rating_icon,
            answered_count=len(values),
            unanswered_count=max(total_responses - len(values), 0),
            average=average,
            buckets=buckets,
        )

    @staticmethod
    def _bucket_labels(question: Question) -> list[str]:
        if question.type in {QuestionType.MULTIPLE_CHOICE, QuestionType.DROPDOWN}:
            return list(question.choices or [])
        if question.type == QuestionType.YES_NO:
            return ["Yes", "No"]
        if question.type == QuestionType.RATING:
            return [str(value) for value in range(1, (question.rating_max or 5) + 1)]
        return []

    @staticmethod
    def _safe_csv_value(value: Any | None) -> str | int | float:
        if value is None:
            return ""
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return value
        text = str(value)
        return f"'{text}" if text.startswith(("=", "+", "-", "@")) else text

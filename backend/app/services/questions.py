from pydantic import TypeAdapter, ValidationError
from sqlalchemy.orm import Session

from app.models.question import Question, QuestionType
from app.repositories.questions import QuestionRepository
from app.schemas.questions import QuestionCreate, QuestionUpdate
from app.services.forms import FormService

question_adapter = TypeAdapter(QuestionCreate)


class QuestionNotFoundError(Exception):
    """Raised when a question does not belong to the requested form."""


class InvalidQuestionError(Exception):
    """Raised when question configuration does not match its type."""

    def __init__(self, errors: list[dict]) -> None:
        self.errors = errors
        super().__init__("Invalid question configuration")


class InvalidQuestionOrderError(Exception):
    """Raised when a reorder request does not contain every question exactly once."""


class QuestionService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.forms = FormService(db)
        self.questions = QuestionRepository(db)

    def list_questions(self, form_id: str) -> list[Question]:
        self.forms.get_form(form_id)
        return self.questions.list_for_form(form_id)

    def create_question(self, form_id: str, payload: QuestionCreate) -> Question:
        self.forms.get_form(form_id)
        values = self._storage_values(payload)
        question = self.questions.add(
            Question(
                form_id=form_id,
                position=self.questions.next_position(form_id),
                **values,
            )
        )
        self.db.commit()
        self.db.refresh(question)
        return question

    def update_question(
        self, form_id: str, question_id: str, payload: QuestionUpdate
    ) -> Question:
        question = self.get_question(form_id, question_id)
        merged = {
            "type": question.type,
            "prompt": question.prompt,
            "description": question.description,
            "required": question.required,
        }
        if question.choices is not None:
            merged["choices"] = question.choices
        if question.rating_max is not None:
            merged["rating_max"] = question.rating_max
        if question.rating_icon is not None:
            merged["rating_icon"] = question.rating_icon

        for field in payload.model_fields_set:
            value = getattr(payload, field)
            if field == "type" and value is None:
                continue
            merged[field] = value

        target_type = merged["type"]
        if target_type not in {QuestionType.MULTIPLE_CHOICE, QuestionType.DROPDOWN}:
            merged.pop("choices", None)
        if target_type != QuestionType.RATING:
            merged.pop("rating_max", None)
            merged.pop("rating_icon", None)

        validated = self._validate(merged)
        for field, value in self._storage_values(validated).items():
            setattr(question, field, value)
        self.db.commit()
        self.db.refresh(question)
        return question

    def duplicate_question(self, form_id: str, question_id: str) -> Question:
        source = self.get_question(form_id, question_id)
        ordered = self.questions.list_for_form(form_id)
        for question in ordered:
            if question.position > source.position:
                question.position += 1
        duplicate = self.questions.add(
            Question(
                form_id=form_id,
                type=source.type,
                prompt=f"{source.prompt} (copy)",
                description=source.description,
                required=source.required,
                position=source.position + 1,
                choices=list(source.choices) if source.choices else None,
                rating_max=source.rating_max,
                rating_icon=source.rating_icon,
            )
        )
        self.db.commit()
        self.db.refresh(duplicate)
        return duplicate

    def delete_question(self, form_id: str, question_id: str) -> None:
        question = self.get_question(form_id, question_id)
        removed_position = question.position
        self.questions.delete(question)
        for sibling in self.questions.list_for_form(form_id):
            if sibling.id != question_id and sibling.position > removed_position:
                sibling.position -= 1
        self.db.commit()

    def reorder_questions(self, form_id: str, question_ids: list[str]) -> list[Question]:
        ordered = self.list_questions(form_id)
        existing_ids = [question.id for question in ordered]
        if len(question_ids) != len(set(question_ids)) or set(question_ids) != set(existing_ids):
            raise InvalidQuestionOrderError
        by_id = {question.id: question for question in ordered}
        for position, question_id in enumerate(question_ids):
            by_id[question_id].position = position
        self.db.commit()
        return self.questions.list_for_form(form_id)

    def get_question(self, form_id: str, question_id: str) -> Question:
        self.forms.get_form(form_id)
        question = self.questions.get_for_form(form_id, question_id)
        if question is None:
            raise QuestionNotFoundError(question_id)
        return question

    @staticmethod
    def _validate(values: dict) -> QuestionCreate:
        try:
            return question_adapter.validate_python(values)
        except ValidationError as error:
            raise InvalidQuestionError(error.errors()) from error

    @staticmethod
    def _storage_values(payload: QuestionCreate) -> dict:
        values = {
            "type": payload.type,
            "prompt": payload.prompt,
            "description": payload.description,
            "required": payload.required,
            "choices": getattr(payload, "choices", None),
            "rating_max": getattr(payload, "rating_max", None),
            "rating_icon": getattr(payload, "rating_icon", None),
        }
        return values

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.question import Question


class QuestionRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_for_form(self, form_id: str) -> list[Question]:
        statement = (
            select(Question)
            .where(Question.form_id == form_id)
            .order_by(Question.position)
        )
        return list(self.db.scalars(statement))

    def get_for_form(self, form_id: str, question_id: str) -> Question | None:
        statement = select(Question).where(
            Question.id == question_id,
            Question.form_id == form_id,
        )
        return self.db.scalar(statement)

    def next_position(self, form_id: str) -> int:
        statement = select(func.coalesce(func.max(Question.position), -1) + 1).where(
            Question.form_id == form_id
        )
        return int(self.db.scalar(statement) or 0)

    def add(self, question: Question) -> Question:
        self.db.add(question)
        self.db.flush()
        self.db.refresh(question)
        return question

    def delete(self, question: Question) -> None:
        self.db.delete(question)

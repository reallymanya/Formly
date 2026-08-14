from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.submission import Answer, Submission


class SubmissionRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def add(self, submission: Submission) -> Submission:
        self.db.add(submission)
        self.db.flush()
        return submission

    def add_answer(self, answer: Answer) -> Answer:
        self.db.add(answer)
        return answer

    def list_for_form(self, form_id: str) -> list[Submission]:
        statement = (
            select(Submission)
            .where(Submission.form_id == form_id)
            .options(selectinload(Submission.answers))
            .order_by(Submission.created_at.desc())
        )
        return list(self.db.scalars(statement))

    def get_for_form(self, form_id: str, submission_id: str) -> Submission | None:
        statement = (
            select(Submission)
            .where(
                Submission.id == submission_id,
                Submission.form_id == form_id,
            )
            .options(selectinload(Submission.answers).selectinload(Answer.question))
        )
        return self.db.scalar(statement)

    def answers_for_form(self, form_id: str) -> list[Answer]:
        statement = (
            select(Answer)
            .join(Submission, Answer.submission_id == Submission.id)
            .where(Submission.form_id == form_id)
        )
        return list(self.db.scalars(statement))

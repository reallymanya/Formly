from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.form import Form, FormStatus


class FormRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self) -> list[Form]:
        statement = select(Form).order_by(Form.updated_at.desc())
        return list(self.db.scalars(statement))

    def get(self, form_id: str) -> Form | None:
        return self.db.get(Form, form_id)

    def get_published_by_public_id(self, public_id: str) -> Form | None:
        statement = select(Form).where(
            Form.public_id == public_id,
            Form.status == FormStatus.PUBLISHED,
        )
        return self.db.scalar(statement)

    def add(self, form: Form) -> Form:
        self.db.add(form)
        self.db.flush()
        self.db.refresh(form)
        return form

    def delete(self, form: Form) -> None:
        self.db.delete(form)

    def public_id_exists(self, public_id: str) -> bool:
        statement = select(Form.id).where(Form.public_id == public_id)
        return self.db.scalar(statement) is not None

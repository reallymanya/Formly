import secrets

from sqlalchemy.orm import Session

from app.models.form import Form, FormStatus
from app.models.question import Question
from app.repositories.forms import FormRepository
from app.repositories.questions import QuestionRepository
from app.schemas.forms import FormSettingsUpdate


class FormNotFoundError(Exception):
    """Raised when a requested form does not exist."""


class FormPublishBlockedError(Exception):
    """Raised when a form has critical readiness problems."""

    def __init__(self, issues: list[str]) -> None:
        self.issues = issues
        super().__init__("; ".join(issues))


class FormService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.forms = FormRepository(db)
        self.questions = QuestionRepository(db)

    def list_forms(self) -> list[Form]:
        return self.forms.list()

    def get_form(self, form_id: str) -> Form:
        form = self.forms.get(form_id)
        if form is None:
            raise FormNotFoundError(form_id)
        return form

    def create_form(self, title: str) -> Form:
        form = self.forms.add(Form(title=title))
        self.db.commit()
        return form

    def rename_form(self, form_id: str, title: str) -> Form:
        form = self.get_form(form_id)
        form.title = title
        self.db.commit()
        self.db.refresh(form)
        return form

    def duplicate_form(self, form_id: str) -> Form:
        source = self.get_form(form_id)
        duplicate = self.forms.add(
            Form(
                title=f"{source.title} (copy)",
                theme_background_color=source.theme_background_color,
                theme_text_color=source.theme_text_color,
                theme_accent_color=source.theme_accent_color,
                theme_button_color=source.theme_button_color,
                thank_you_heading=source.thank_you_heading,
                thank_you_description=source.thank_you_description,
                thank_you_button_label=source.thank_you_button_label,
                thank_you_button_url=source.thank_you_button_url,
            )
        )
        for question in self.questions.list_for_form(source.id):
            self.questions.add(
                Question(
                    form_id=duplicate.id,
                    type=question.type,
                    prompt=question.prompt,
                    description=question.description,
                    required=question.required,
                    position=question.position,
                    choices=list(question.choices) if question.choices else None,
                    rating_max=question.rating_max,
                    rating_icon=question.rating_icon,
                )
            )
        self.db.commit()
        self.db.refresh(duplicate)
        return duplicate

    def delete_form(self, form_id: str) -> None:
        form = self.get_form(form_id)
        self.forms.delete(form)
        self.db.commit()

    def publish_form(self, form_id: str) -> Form:
        form = self.get_form(form_id)
        questions = self.questions.list_for_form(form_id)
        issues: list[str] = []
        if not form.title.strip():
            issues.append("add a form title")
        if not questions:
            issues.append("add at least one question")
        for index, question in enumerate(questions, start=1):
            if not question.prompt.strip():
                issues.append(f"complete question {index}")
            if question.type.value in {"multiple_choice", "dropdown"}:
                choices = [choice.strip().lower() for choice in question.choices or []]
                if len(choices) < 2 or not all(choices) or len(set(choices)) != len(choices):
                    issues.append(f"fix the options in question {index}")
        if issues:
            raise FormPublishBlockedError(issues)
        if form.public_id is None:
            form.public_id = self._create_public_id()
        form.status = FormStatus.PUBLISHED
        self.db.commit()
        self.db.refresh(form)
        return form

    def unpublish_form(self, form_id: str) -> Form:
        form = self.get_form(form_id)
        form.status = FormStatus.DRAFT
        self.db.commit()
        self.db.refresh(form)
        return form

    def update_settings(self, form_id: str, settings: FormSettingsUpdate) -> Form:
        form = self.get_form(form_id)
        for field, value in settings.model_dump().items():
            setattr(form, field, value)
        self.db.commit()
        self.db.refresh(form)
        return form

    def _create_public_id(self) -> str:
        while True:
            public_id = secrets.token_urlsafe(9)
            if not self.forms.public_id_exists(public_id):
                return public_id

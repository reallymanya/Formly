"""Create a small, repeatable demo dataset for local and deployed environments."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import NAMESPACE_URL, uuid5

from sqlalchemy import delete, or_, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Answer, Form, FormStatus, Question, QuestionType, RatingIcon, Submission

SEED_FORM_IDS = (
    "dc9e27b8-e783-4e1d-a58c-a5067c42ed92",
    "449efb18-41f5-4e16-8d5f-877881de820e",
)


@dataclass(frozen=True)
class QuestionSeed:
    key: str
    id: str
    type: QuestionType
    prompt: str
    description: str | None = None
    required: bool = False
    choices: tuple[str, ...] | None = None
    rating_max: int | None = None
    rating_icon: RatingIcon | None = None


@dataclass(frozen=True)
class ResponseSeed:
    id: str
    days_ago: int
    answers: dict[str, Any]


@dataclass(frozen=True)
class FormSeed:
    id: str
    title: str
    public_id: str
    questions: tuple[QuestionSeed, ...]
    responses: tuple[ResponseSeed, ...]
    theme_background_color: str = "#f6f1e8"
    theme_text_color: str = "#17211d"
    theme_accent_color: str = "#ff725e"
    theme_button_color: str = "#17211d"
    thank_you_heading: str = "Thank you for sharing."
    thank_you_description: str = "Your response has been submitted successfully."
    thank_you_button_label: str | None = None
    thank_you_button_url: str | None = None


FORM_SEEDS = (
    FormSeed(
        id=SEED_FORM_IDS[0],
        title="Candidate experience pulse",
        public_id="formly-candidate-demo",
        questions=(
            QuestionSeed(
                key="role",
                id="85163c08-114f-4f60-95aa-e7dd58ebdd76",
                type=QuestionType.MULTIPLE_CHOICE,
                prompt="Which role did you interview for?",
                required=True,
                choices=("Engineering", "Product", "Design", "Operations"),
            ),
            QuestionSeed(
                key="improvement",
                id="2b67eafb-e644-4acd-8f83-80fb7ff992e2",
                type=QuestionType.LONG_TEXT,
                prompt="What could make our interview process better?",
                description="Share one moment we should improve or preserve.",
            ),
            QuestionSeed(
                key="clarity",
                id="a8735405-f2a9-42dd-8d6e-49b81d9f91a6",
                type=QuestionType.RATING,
                prompt="How clear were the next steps?",
                required=True,
                rating_max=5,
                rating_icon=RatingIcon.SMILEY,
            ),
            QuestionSeed(
                key="recommend",
                id="67cc0271-951f-4da6-bbea-c922d1b376f3",
                type=QuestionType.YES_NO,
                prompt="Would you recommend interviewing with us?",
                required=True,
            ),
            QuestionSeed(
                key="email",
                id="61155c7c-3da0-4cb4-a419-2b8d491e1c17",
                type=QuestionType.EMAIL,
                prompt="Where can we follow up?",
                description="Optional - only if you would like a reply.",
            ),
        ),
        responses=(
            ResponseSeed(
                "2a7946cc-0cb9-4a68-ab8a-84c82a353478",
                1,
                {
                    "role": "Engineering",
                    "improvement": "Share feedback sooner after the technical round.",
                    "clarity": 5,
                    "recommend": "Yes",
                    "email": "alex@example.com",
                },
            ),
            ResponseSeed(
                "775028f8-4b2a-4f26-925d-ad067a3f913c",
                2,
                {
                    "role": "Product",
                    "improvement": "The case-study brief could include a clearer time limit.",
                    "clarity": 4,
                    "recommend": "Yes",
                },
            ),
            ResponseSeed(
                "788b3eb3-0872-4775-8ef5-fbb42790bf9d",
                4,
                {
                    "role": "Design",
                    "improvement": "I appreciated meeting the people I would work with.",
                    "clarity": 5,
                    "recommend": "Yes",
                    "email": "maya@example.com",
                },
            ),
            ResponseSeed(
                "c19e2705-65a3-457f-8a99-e76f584531d2",
                6,
                {
                    "role": "Operations",
                    "improvement": "Reduce the gap between the first and second rounds.",
                    "clarity": 3,
                    "recommend": "No",
                },
            ),
            ResponseSeed(
                "ec51b3a5-b121-475a-ae93-feb1593f7fe4",
                8,
                {
                    "role": "Engineering",
                    "improvement": "A short preparation guide would help candidates.",
                    "clarity": 4,
                    "recommend": "Yes",
                },
            ),
        ),
    ),
    FormSeed(
        id=SEED_FORM_IDS[1],
        title="Design systems workshop",
        public_id="formly-workshop-demo",
        questions=(
            QuestionSeed(
                key="name",
                id="fc78c222-fbba-46de-a188-087021d1bfd2",
                type=QuestionType.SHORT_TEXT,
                prompt="What should we call you?",
                required=True,
            ),
            QuestionSeed(
                key="email",
                id="e24f0cb0-5464-4860-898f-0734379a417e",
                type=QuestionType.EMAIL,
                prompt="What is your email address?",
                required=True,
            ),
            QuestionSeed(
                key="track",
                id="28fb55ce-2fb4-4bbc-855e-4815c3098b83",
                type=QuestionType.DROPDOWN,
                prompt="Which learning track interests you most?",
                required=True,
                choices=("Frontend", "Backend", "Product design", "Data & AI"),
            ),
            QuestionSeed(
                key="experience",
                id="f86c07e0-38e5-457e-8289-eb0fdca076d7",
                type=QuestionType.NUMBER,
                prompt="How many years have you worked in product teams?",
                description="An estimate is completely fine.",
            ),
        ),
        responses=(
            ResponseSeed(
                "160c601b-4700-4812-9228-2937805f8ed1",
                1,
                {
                    "name": "Aarav",
                    "email": "aarav@example.com",
                    "track": "Frontend",
                    "experience": 2,
                },
            ),
            ResponseSeed(
                "c3148636-94fc-4b5b-b40a-6dd3c41a104b",
                3,
                {
                    "name": "Diya",
                    "email": "diya@example.com",
                    "track": "Product design",
                    "experience": 4,
                },
            ),
            ResponseSeed(
                "b4c40bd1-65b5-49d6-815f-1d3112322795",
                5,
                {
                    "name": "Kabir",
                    "email": "kabir@example.com",
                    "track": "Backend",
                    "experience": 1,
                },
            ),
            ResponseSeed(
                "a348efda-02aa-4efc-93dd-b922bb0c979a",
                7,
                {
                    "name": "Meera",
                    "email": "meera@example.com",
                    "track": "Data & AI",
                    "experience": 3,
                },
            ),
        ),
        theme_background_color="#e8f4ec",
        theme_text_color="#17382d",
        theme_accent_color="#ee725f",
        theme_button_color="#245c49",
        thank_you_heading="You're on the list.",
        thank_you_description="We'll send workshop details to your inbox shortly.",
        thank_you_button_label="Explore Formly",
        thank_you_button_url="/",
    ),
)


def _answer_id(submission_id: str, question_id: str) -> str:
    return str(uuid5(NAMESPACE_URL, f"formly-seed:{submission_id}:{question_id}"))


def _remove_previous_seed(db: Session) -> None:
    submission_ids = select(Submission.id).where(Submission.form_id.in_(SEED_FORM_IDS))
    question_ids = select(Question.id).where(Question.form_id.in_(SEED_FORM_IDS))
    db.execute(
        delete(Answer).where(
            or_(
                Answer.submission_id.in_(submission_ids),
                Answer.question_id.in_(question_ids),
            )
        )
    )
    db.execute(delete(Submission).where(Submission.form_id.in_(SEED_FORM_IDS)))
    db.execute(delete(Question).where(Question.form_id.in_(SEED_FORM_IDS)))
    db.execute(delete(Form).where(Form.id.in_(SEED_FORM_IDS)))


def seed_database(db: Session) -> list[Form]:
    """Replace only Formly's stable demo records and preserve creator-owned forms."""

    _remove_previous_seed(db)
    now = datetime.now(UTC).replace(microsecond=0)
    seeded_forms: list[Form] = []

    for index, form_seed in enumerate(FORM_SEEDS):
        form = Form(
            id=form_seed.id,
            title=form_seed.title,
            status=FormStatus.PUBLISHED,
            public_id=form_seed.public_id,
            response_count=len(form_seed.responses),
            theme_background_color=form_seed.theme_background_color,
            theme_text_color=form_seed.theme_text_color,
            theme_accent_color=form_seed.theme_accent_color,
            theme_button_color=form_seed.theme_button_color,
            thank_you_heading=form_seed.thank_you_heading,
            thank_you_description=form_seed.thank_you_description,
            thank_you_button_label=form_seed.thank_you_button_label,
            thank_you_button_url=form_seed.thank_you_button_url,
            created_at=now - timedelta(days=30 - index * 4),
            updated_at=now - timedelta(hours=index),
        )
        db.add(form)
        seeded_forms.append(form)

        questions_by_key: dict[str, Question] = {}
        for position, question_seed in enumerate(form_seed.questions):
            question = Question(
                id=question_seed.id,
                form_id=form_seed.id,
                type=question_seed.type,
                prompt=question_seed.prompt,
                description=question_seed.description,
                required=question_seed.required,
                position=position,
                choices=list(question_seed.choices) if question_seed.choices else None,
                rating_max=question_seed.rating_max,
                rating_icon=question_seed.rating_icon,
                created_at=form.created_at,
                updated_at=form.updated_at,
            )
            db.add(question)
            questions_by_key[question_seed.key] = question

        for response_seed in form_seed.responses:
            submission = Submission(
                id=response_seed.id,
                form_id=form_seed.id,
                created_at=now - timedelta(days=response_seed.days_ago),
            )
            db.add(submission)
            for question_key, value in response_seed.answers.items():
                question = questions_by_key[question_key]
                db.add(
                    Answer(
                        id=_answer_id(submission.id, question.id),
                        submission_id=submission.id,
                        question_id=question.id,
                        value=value,
                    )
                )

    db.commit()
    return seeded_forms


def main() -> None:
    try:
        with SessionLocal() as db:
            forms = seed_database(db)
    except OperationalError as error:
        raise SystemExit("Database is not ready. Run `alembic upgrade head` first.") from error

    print("Seeded Formly demo data:")
    for form in forms:
        print(f"- {form.title}: {form.response_count} responses, /f/{form.public_id}")


if __name__ == "__main__":
    main()

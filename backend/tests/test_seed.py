from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models import Answer, Form, FormStatus, Question, QuestionType, Submission
from app.seed import FORM_SEEDS, SEED_FORM_IDS, seed_database


def test_seed_is_complete_repeatable_and_preserves_creator_forms() -> None:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)

    with session_factory() as db:
        creator_form = Form(title="My own form")
        db.add(creator_form)
        db.commit()
        creator_form_id = creator_form.id

        seed_database(db)
        seed_database(db)

        seeded_forms = list(db.scalars(select(Form).where(Form.id.in_(SEED_FORM_IDS))))
        seeded_questions = list(
            db.scalars(select(Question).where(Question.form_id.in_(SEED_FORM_IDS)))
        )
        submission_count = db.scalar(
            select(func.count()).select_from(Submission).where(Submission.form_id.in_(SEED_FORM_IDS))
        )
        answer_count = db.scalar(
            select(func.count())
            .select_from(Answer)
            .join(Submission)
            .where(Submission.form_id.in_(SEED_FORM_IDS))
        )

        assert db.get(Form, creator_form_id) is not None
        assert len(seeded_forms) == 2
        assert all(form.status == FormStatus.PUBLISHED for form in seeded_forms)
        assert all(form.public_id and form.response_count > 0 for form in seeded_forms)
        assert {question.type for question in seeded_questions} == set(QuestionType)
        assert submission_count == sum(len(form.responses) for form in FORM_SEEDS)
        assert answer_count == sum(
            len(response.answers)
            for form in FORM_SEEDS
            for response in form.responses
        )

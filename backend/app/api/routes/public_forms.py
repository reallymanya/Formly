from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.public_forms import (
    PublicFormResponse,
    PublicQuestionResponse,
    SubmissionCreate,
    SubmissionCreated,
)
from app.services.public_forms import (
    InvalidSubmissionError,
    PublicFormNotFoundError,
    PublicFormService,
)

router = APIRouter(prefix="/public/forms", tags=["public forms"])
DatabaseSession = Annotated[Session, Depends(get_db)]


def get_service(db: DatabaseSession) -> PublicFormService:
    return PublicFormService(db)


PublicFormServiceDependency = Annotated[PublicFormService, Depends(get_service)]


def not_found(public_id: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"Published form {public_id} was not found")


@router.get("/{public_id}", response_model=PublicFormResponse)
def get_public_form(
    public_id: str, service: PublicFormServiceDependency
) -> PublicFormResponse:
    try:
        form, questions = service.get_public_form(public_id)
    except PublicFormNotFoundError as error:
        raise not_found(public_id) from error
    return PublicFormResponse(
        public_id=public_id,
        title=form.title,
        theme_background_color=form.theme_background_color,
        theme_text_color=form.theme_text_color,
        theme_accent_color=form.theme_accent_color,
        theme_button_color=form.theme_button_color,
        thank_you_heading=form.thank_you_heading,
        thank_you_description=form.thank_you_description,
        thank_you_button_label=form.thank_you_button_label,
        thank_you_button_url=form.thank_you_button_url,
        questions=[
            PublicQuestionResponse.model_validate(question, from_attributes=True)
            for question in questions
        ],
    )


@router.post(
    "/{public_id}/responses",
    response_model=SubmissionCreated,
    status_code=status.HTTP_201_CREATED,
)
def create_response(
    public_id: str,
    payload: SubmissionCreate,
    service: PublicFormServiceDependency,
) -> SubmissionCreated:
    try:
        submission = service.submit(public_id, payload)
    except PublicFormNotFoundError as error:
        raise not_found(public_id) from error
    except InvalidSubmissionError as error:
        raise HTTPException(
            status_code=422,
            detail=[
                {"question_id": item.question_id, "message": item.message}
                for item in error.errors
            ],
        ) from error
    return SubmissionCreated(
        id=submission.id,
        submitted_at=submission.created_at,
        answered_count=len(submission.answers),
    )

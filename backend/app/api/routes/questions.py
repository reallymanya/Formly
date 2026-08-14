from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.questions import (
    QuestionCreate,
    QuestionOrderUpdate,
    QuestionResponse,
    QuestionUpdate,
)
from app.services.forms import FormNotFoundError
from app.services.questions import (
    InvalidQuestionError,
    InvalidQuestionOrderError,
    QuestionNotFoundError,
    QuestionService,
)

router = APIRouter(prefix="/forms/{form_id}/questions", tags=["questions"])
DatabaseSession = Annotated[Session, Depends(get_db)]


def get_service(db: DatabaseSession) -> QuestionService:
    return QuestionService(db)


QuestionServiceDependency = Annotated[QuestionService, Depends(get_service)]


def not_found(resource: str, resource_id: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{resource} {resource_id} was not found")


@router.get("", response_model=list[QuestionResponse])
def list_questions(form_id: str, service: QuestionServiceDependency) -> list[QuestionResponse]:
    try:
        return [QuestionResponse.model_validate(item) for item in service.list_questions(form_id)]
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error


@router.post("", response_model=QuestionResponse, status_code=status.HTTP_201_CREATED)
def create_question(
    form_id: str, payload: QuestionCreate, service: QuestionServiceDependency
) -> QuestionResponse:
    try:
        return QuestionResponse.model_validate(service.create_question(form_id, payload))
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error


@router.patch("/{question_id}", response_model=QuestionResponse)
def update_question(
    form_id: str,
    question_id: str,
    payload: QuestionUpdate,
    service: QuestionServiceDependency,
) -> QuestionResponse:
    try:
        return QuestionResponse.model_validate(
            service.update_question(form_id, question_id, payload)
        )
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error
    except QuestionNotFoundError as error:
        raise not_found("Question", question_id) from error
    except InvalidQuestionError as error:
        raise HTTPException(status_code=422, detail=error.errors) from error


@router.post("/{question_id}/duplicate", response_model=QuestionResponse, status_code=201)
def duplicate_question(
    form_id: str, question_id: str, service: QuestionServiceDependency
) -> QuestionResponse:
    try:
        return QuestionResponse.model_validate(
            service.duplicate_question(form_id, question_id)
        )
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error
    except QuestionNotFoundError as error:
        raise not_found("Question", question_id) from error


@router.put("/order", response_model=list[QuestionResponse])
def reorder_questions(
    form_id: str,
    payload: QuestionOrderUpdate,
    service: QuestionServiceDependency,
) -> list[QuestionResponse]:
    try:
        return [
            QuestionResponse.model_validate(item)
            for item in service.reorder_questions(form_id, payload.question_ids)
        ]
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error
    except InvalidQuestionOrderError as error:
        raise HTTPException(
            status_code=422,
            detail="Question order must contain every question exactly once",
        ) from error


@router.delete("/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question(
    form_id: str, question_id: str, service: QuestionServiceDependency
) -> Response:
    try:
        service.delete_question(form_id, question_id)
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error
    except QuestionNotFoundError as error:
        raise not_found("Question", question_id) from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)

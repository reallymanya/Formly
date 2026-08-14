from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.results import (
    ResponseAnswer,
    ResponseDetail,
    ResponseListItem,
    ResultsSummary,
)
from app.services.forms import FormNotFoundError
from app.services.results import ResultsService, SubmissionNotFoundError

router = APIRouter(prefix="/forms/{form_id}", tags=["results"])
DatabaseSession = Annotated[Session, Depends(get_db)]


def get_service(db: DatabaseSession) -> ResultsService:
    return ResultsService(db)


ResultsServiceDependency = Annotated[ResultsService, Depends(get_service)]


def not_found(resource: str, resource_id: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{resource} {resource_id} was not found")


@router.get("/responses", response_model=list[ResponseListItem])
def list_responses(
    form_id: str, service: ResultsServiceDependency
) -> list[ResponseListItem]:
    try:
        responses = service.list_responses(form_id)
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error
    return [
        ResponseListItem(
            id=response.id,
            submitted_at=response.created_at,
            answered_count=len(response.answers),
        )
        for response in responses
    ]


@router.get("/responses/export.csv", response_class=Response)
def export_responses(form_id: str, service: ResultsServiceDependency) -> Response:
    try:
        content, filename = service.export_csv(form_id)
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/responses/{submission_id}", response_model=ResponseDetail)
def get_response(
    form_id: str,
    submission_id: str,
    service: ResultsServiceDependency,
) -> ResponseDetail:
    try:
        response = service.get_response(form_id, submission_id)
        questions = service.questions.list_for_form(form_id)
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error
    except SubmissionNotFoundError as error:
        raise not_found("Response", submission_id) from error

    values = {answer.question_id: answer.value for answer in response.answers}
    return ResponseDetail(
        id=response.id,
        form_id=response.form_id,
        submitted_at=response.created_at,
        answers=[
            ResponseAnswer(
                question_id=question.id,
                question=question.prompt,
                type=question.type,
                position=question.position,
                value=values.get(question.id),
            )
            for question in questions
        ],
    )


@router.get("/results/summary", response_model=ResultsSummary)
def get_results_summary(
    form_id: str, service: ResultsServiceDependency
) -> ResultsSummary:
    try:
        return service.summary(form_id)
    except FormNotFoundError as error:
        raise not_found("Form", form_id) from error

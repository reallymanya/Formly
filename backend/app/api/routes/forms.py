from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.forms import FormCreate, FormResponse, FormSettingsUpdate, FormUpdate
from app.services.forms import FormNotFoundError, FormPublishBlockedError, FormService

router = APIRouter(prefix="/forms", tags=["forms"])
DatabaseSession = Annotated[Session, Depends(get_db)]


def get_service(db: DatabaseSession) -> FormService:
    return FormService(db)


FormServiceDependency = Annotated[FormService, Depends(get_service)]


def not_found(form_id: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"Form {form_id} was not found")


@router.get("", response_model=list[FormResponse])
def list_forms(service: FormServiceDependency) -> list[FormResponse]:
    return [FormResponse.model_validate(form) for form in service.list_forms()]


@router.post("", response_model=FormResponse, status_code=status.HTTP_201_CREATED)
def create_form(payload: FormCreate, service: FormServiceDependency) -> FormResponse:
    return FormResponse.model_validate(service.create_form(payload.title))


@router.get("/{form_id}", response_model=FormResponse)
def get_form(form_id: str, service: FormServiceDependency) -> FormResponse:
    try:
        return FormResponse.model_validate(service.get_form(form_id))
    except FormNotFoundError as error:
        raise not_found(form_id) from error


@router.patch("/{form_id}", response_model=FormResponse)
def rename_form(
    form_id: str, payload: FormUpdate, service: FormServiceDependency
) -> FormResponse:
    try:
        return FormResponse.model_validate(service.rename_form(form_id, payload.title))
    except FormNotFoundError as error:
        raise not_found(form_id) from error


@router.patch("/{form_id}/settings", response_model=FormResponse)
def update_form_settings(
    form_id: str, payload: FormSettingsUpdate, service: FormServiceDependency
) -> FormResponse:
    try:
        return FormResponse.model_validate(service.update_settings(form_id, payload))
    except FormNotFoundError as error:
        raise not_found(form_id) from error


@router.post("/{form_id}/duplicate", response_model=FormResponse, status_code=201)
def duplicate_form(form_id: str, service: FormServiceDependency) -> FormResponse:
    try:
        return FormResponse.model_validate(service.duplicate_form(form_id))
    except FormNotFoundError as error:
        raise not_found(form_id) from error


@router.post("/{form_id}/publish", response_model=FormResponse)
def publish_form(form_id: str, service: FormServiceDependency) -> FormResponse:
    try:
        return FormResponse.model_validate(service.publish_form(form_id))
    except FormNotFoundError as error:
        raise not_found(form_id) from error
    except FormPublishBlockedError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Form is not ready to publish: {'; '.join(error.issues)}.",
        ) from error


@router.post("/{form_id}/unpublish", response_model=FormResponse)
def unpublish_form(form_id: str, service: FormServiceDependency) -> FormResponse:
    try:
        return FormResponse.model_validate(service.unpublish_form(form_id))
    except FormNotFoundError as error:
        raise not_found(form_id) from error


@router.delete("/{form_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_form(form_id: str, service: FormServiceDependency) -> Response:
    try:
        service.delete_form(form_id)
    except FormNotFoundError as error:
        raise not_found(form_id) from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)

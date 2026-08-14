from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.health import HealthResponse

router = APIRouter(prefix="/health", tags=["health"])
DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=HealthResponse)
def health_check(db: DatabaseSession) -> HealthResponse:
    """Verify that both the API process and its database are ready."""

    db.execute(text("SELECT 1"))
    return HealthResponse(status="ok", service="form-builder-api", database="connected")

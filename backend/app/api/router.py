from fastapi import APIRouter

from app.api.routes import forms, health, public_forms, questions, results

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(forms.router)
api_router.include_router(questions.router)
api_router.include_router(public_forms.router)
api_router.include_router(results.router)

import re
from datetime import datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationInfo,
    field_validator,
    model_validator,
)

from app.models.form import FormStatus


class FormTitle(BaseModel):
    title: str = Field(min_length=1, max_length=120)

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        title = value.strip()
        if not title:
            raise ValueError("Title cannot be blank")
        return title


class FormCreate(FormTitle):
    pass


class FormUpdate(FormTitle):
    pass


HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


class FormSettingsUpdate(BaseModel):
    theme_background_color: str
    theme_text_color: str
    theme_accent_color: str
    theme_button_color: str
    thank_you_heading: str = Field(min_length=1, max_length=120)
    thank_you_description: str = Field(min_length=1, max_length=500)
    thank_you_button_label: str | None = Field(default=None, max_length=60)
    thank_you_button_url: str | None = Field(default=None, max_length=500)

    @field_validator(
        "theme_background_color",
        "theme_text_color",
        "theme_accent_color",
        "theme_button_color",
    )
    @classmethod
    def validate_color(cls, value: str) -> str:
        color = value.strip().lower()
        if not HEX_COLOR.fullmatch(color):
            raise ValueError("Use a six-digit hex color such as #ff725e")
        return color

    @field_validator("thank_you_heading", "thank_you_description")
    @classmethod
    def required_copy_must_not_be_blank(cls, value: str) -> str:
        copy = value.strip()
        if not copy:
            raise ValueError("This field cannot be blank")
        return copy

    @field_validator("thank_you_button_label", "thank_you_button_url")
    @classmethod
    def normalize_optional_copy(
        cls, value: str | None, info: ValidationInfo
    ) -> str | None:
        if value is None:
            return None
        copy = value.strip()
        if not copy:
            return None
        if info.field_name == "thank_you_button_url" and not (
            copy.startswith("/")
            or copy.startswith("https://")
            or copy.startswith("http://")
        ):
            return f"https://{copy}"
        return copy

    @model_validator(mode="after")
    def validate_button(self) -> "FormSettingsUpdate":
        if bool(self.thank_you_button_label) != bool(self.thank_you_button_url):
            raise ValueError("Thank-you button label and URL must be provided together")
        if self.thank_you_button_url and not (
            self.thank_you_button_url.startswith("/")
            or self.thank_you_button_url.startswith("https://")
            or self.thank_you_button_url.startswith("http://")
        ):
            raise ValueError("Thank-you button URL must be a site path or http(s) URL")
        return self


class FormResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    status: FormStatus
    public_id: str | None
    share_path: str | None
    response_count: int
    theme_background_color: str
    theme_text_color: str
    theme_accent_color: str
    theme_button_color: str
    thank_you_heading: str
    thank_you_description: str
    thank_you_button_label: str | None
    thank_you_button_url: str | None
    created_at: datetime
    updated_at: datetime

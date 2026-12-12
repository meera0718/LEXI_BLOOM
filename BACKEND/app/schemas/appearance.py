"""Pydantic schemas & HEX validation for user appearance preferences."""

from datetime import datetime
import re
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

_HEX_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")

FeatureKey = Literal[
    "reader",
    "simplify",
    "voice",
    "visual",
    "quiz",
    "words",
    "notes",
    "lens",
    "connect",
]


def _validate_hex(value: str) -> str:
    cleaned = value.strip()
    if not _HEX_RE.match(cleaned):
        raise ValueError(f"Invalid HEX colour '{value}'. Expected format #RRGGBB.")
    return cleaned.upper()


class ThemeColorsSchema(BaseModel):
    app_background: str = "#FDF8EE"
    reading_surface_background: str = "#FFFDF8"
    text_color: str = "#1F2937"
    heading_color: str = "#145352"
    link_color: str = "#1D6F6E"
    card_background: str = "#FFFDF8"
    sidebar_background: str = "#F3ECE0"
    border_color: str = "#D9D2C5"
    highlight_color: str = "#FEF08A"

    @field_validator("*")
    @classmethod
    def check_hex_colour(cls, v: str) -> str:
        return _validate_hex(v)


class FeatureThemeOverrideSchema(BaseModel):
    enabled: bool = False
    preset_id: str | None = Field(default=None, max_length=64)
    colors: ThemeColorsSchema = Field(default_factory=ThemeColorsSchema)


class CustomSavedThemeSchema(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=80)
    colors: ThemeColorsSchema


class DashboardLayoutConfigSchema(BaseModel):
    layout_mode: Literal["spacious", "balanced", "compact"] = "balanced"
    section_order: list[str] = Field(default_factory=list, max_length=20)
    hidden_sections: list[str] = Field(default_factory=list, max_length=20)


class DashboardLayoutsUpdateRequest(BaseModel):
    dashboard_layouts: dict[str, DashboardLayoutConfigSchema] = Field(
        default_factory=dict
    )


class TypographySettingsSchema(BaseModel):
    font_family: str = Field(default="Atkinson Hyperlegible", min_length=1, max_length=64)
    font_size: int = Field(default=17, ge=12, le=32)
    font_weight: int = Field(default=400, ge=300, le=700)
    line_spacing: float = Field(default=1.6, ge=1.2, le=2.6)
    letter_spacing: float = Field(default=0.03, ge=0.0, le=0.25)
    word_spacing: float = Field(default=0.08, ge=0.0, le=0.6)
    paragraph_spacing: float = Field(default=1.0, ge=0.4, le=2.5)
    reading_width: int = Field(default=72, ge=45, le=110)
    reading_ruler: bool = False
    focus_mode: bool = False
    reduced_motion: bool = False
    high_contrast: bool = False


class AppearancePreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    active_preset: str
    global_colors: ThemeColorsSchema
    feature_overrides: dict[str, FeatureThemeOverrideSchema] = Field(
        default_factory=dict
    )
    custom_themes: list[CustomSavedThemeSchema] = Field(default_factory=list)
    typography: TypographySettingsSchema
    dashboard_layouts: dict[str, DashboardLayoutConfigSchema] = Field(
        default_factory=dict
    )
    updated_at: datetime


class AppearancePreferenceUpdateRequest(BaseModel):
    active_preset: str | None = Field(default=None, min_length=1, max_length=64)
    global_colors: ThemeColorsSchema | None = None
    feature_overrides: dict[FeatureKey, FeatureThemeOverrideSchema] | None = None
    custom_themes: list[CustomSavedThemeSchema] | None = Field(
        default=None, max_length=15
    )
    typography: TypographySettingsSchema | None = None


__all__ = [
    "AppearancePreferenceResponse",
    "AppearancePreferenceUpdateRequest",
    "CustomSavedThemeSchema",
    "FeatureThemeOverrideSchema",
    "ThemeColorsSchema",
    "TypographySettingsSchema",
]

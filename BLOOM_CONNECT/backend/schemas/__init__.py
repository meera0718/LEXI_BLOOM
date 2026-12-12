"""Pydantic schemas for BLOOM_CONNECT backend API endpoints."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from BACKEND.app.authentication.schemas import UserProfileResponse


class ConnectCapabilitiesResponse(BaseModel):
    extension_version: str
    min_chrome_version: str
    api_version: str = "v1"
    max_selection_chars: int
    max_page_chars: int
    supported_themes: list[str]
    supported_simplification_modes: list[str]
    supported_lens_presets: list[str]
    privacy_summary: str


class ConnectLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=320)
    password: str = Field(..., min_length=1, max_length=128)
    device_label: str = Field(default="Chrome Extension", min_length=1, max_length=120)
    extension_version: str = Field(default="0.1.0", min_length=1, max_length=32)


class ConnectSessionExchangeRequest(BaseModel):
    device_label: str = Field(default="Chrome Extension", min_length=1, max_length=120)
    extension_version: str = Field(default="0.1.0", min_length=1, max_length=32)


class ConnectRefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=20, max_length=256)


class ConnectLogoutRequest(BaseModel):
    session_id: UUID | None = None
    refresh_token: str | None = Field(default=None, max_length=256)


class ConnectSessionInfoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    device_label: str
    extension_version: str
    last_active_at: datetime
    expires_at: datetime
    revoked_at: datetime | None = None
    created_at: datetime


class ConnectSessionListResponse(BaseModel):
    items: list[ConnectSessionInfoResponse]


class ConnectAuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    session: ConnectSessionInfoResponse
    user: UserProfileResponse


class ConnectLogoutResponse(BaseModel):
    logged_out: bool = True
    message: str = "Extension session revoked."


class ConnectPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    font_family: str
    font_size: int
    line_spacing: float
    letter_spacing: float
    word_spacing: float
    theme: str
    default_simplification_mode: str
    preferred_speech_rate: float
    selected_voice_uri: str | None = None
    allow_page_extraction: bool
    save_history_in_app: bool
    open_links_in_new_tab: bool
    web_app_base_url: str
    created_at: datetime
    updated_at: datetime


class ConnectPreferenceUpdateRequest(BaseModel):
    font_family: Literal[
        "Atkinson Hyperlegible",
        "Lexend",
        "OpenDyslexic",
        "Verdana",
        "Arial",
    ] | None = None
    font_size: int | None = Field(default=None, ge=12, le=32)
    line_spacing: float | None = Field(default=None, ge=1.2, le=2.5)
    letter_spacing: float | None = Field(default=None, ge=0.0, le=0.2)
    word_spacing: float | None = Field(default=None, ge=0.0, le=0.5)
    theme: Literal["cream", "paper", "mint", "high_contrast"] | None = None
    default_simplification_mode: Literal[
        "simple", "very_simple", "balanced"
    ] | None = None
    preferred_speech_rate: float | None = Field(default=None, ge=0.25, le=2.5)
    selected_voice_uri: str | None = Field(default=None, max_length=255)
    clear_selected_voice: bool = False
    allow_page_extraction: bool | None = None
    save_history_in_app: bool | None = None
    open_links_in_new_tab: bool | None = None
    web_app_base_url: str | None = Field(default=None, min_length=7, max_length=255)


class ReaderIngestRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    source_url: str = Field(..., min_length=8, max_length=2048)
    content: str = Field(..., min_length=15)
    source_mode: Literal["selected_text", "full_page"] = "selected_text"
    source_type: str | None = Field(default=None, max_length=48)
    adapter_id: str | None = Field(default=None, max_length=64)


class ConnectUrlFetchRequest(BaseModel):
    url: str = Field(..., min_length=8, max_length=2048)
    save_to_reader: bool = True


class ConnectUrlFetchResponse(BaseModel):
    title: str
    source_url: str
    domain: str
    content: str
    character_count: int
    warnings: list[str] = Field(default_factory=list)
    document_id: UUID | None = None


class ConnectCapturedSourceItem(BaseModel):
    document_id: UUID
    title: str
    source_url: str
    domain: str
    source_mode: str
    source_type: str
    capture_status: str
    character_count: int
    extracted_text: str
    captured_at: datetime
    adapter_id: str | None = None


class ConnectCapturedSourceListResponse(BaseModel):
    items: list[ConnectCapturedSourceItem]


ConnectLibraryCategory = Literal[
    "captured_webpages",
    "reader_documents",
    "simplifications",
    "visuals",
    "quizzes",
    "vocabulary",
    "notes",
    "learning_packs",
]


class ConnectLibraryItemResponse(BaseModel):
    category: ConnectLibraryCategory
    feature: Literal[
        "reader",
        "simplify",
        "voice",
        "visual",
        "quiz",
        "words",
        "notes",
        "lens",
    ]
    item_id: str
    title: str
    source_website: str | None = None
    content_type: str
    status: str
    created_at: datetime
    last_activity: datetime
    app_path: str


class ConnectLibraryResponse(BaseModel):
    items: list[ConnectLibraryItemResponse]


class ConnectLibraryDeleteResponse(BaseModel):
    deleted: bool = True
    category: str
    item_id: str


class ConnectActivityItemResponse(BaseModel):
    feature: Literal[
        "reader",
        "simplify",
        "voice",
        "visual",
        "quiz",
        "words",
        "notes",
        "lens",
    ]
    item_id: str
    title: str
    subtitle: str
    status: str
    created_at: datetime
    app_path: str


class ConnectActivityResponse(BaseModel):
    items: list[ConnectActivityItemResponse]


__all__ = [
    "ConnectActivityItemResponse",
    "ConnectActivityResponse",
    "ConnectAuthResponse",
    "ConnectCapabilitiesResponse",
    "ConnectCapturedSourceItem",
    "ConnectCapturedSourceListResponse",
    "ConnectLibraryCategory",
    "ConnectLibraryDeleteResponse",
    "ConnectLibraryItemResponse",
    "ConnectLibraryResponse",
    "ConnectLoginRequest",
    "ConnectUrlFetchRequest",
    "ConnectUrlFetchResponse",
    "ConnectLogoutRequest",
    "ConnectLogoutResponse",
    "ConnectPreferenceResponse",
    "ConnectPreferenceUpdateRequest",
    "ConnectRefreshRequest",
    "ConnectSessionExchangeRequest",
    "ConnectSessionInfoResponse",
    "ConnectSessionListResponse",
    "ReaderIngestRequest",
]

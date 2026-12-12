"""Service layer for BLOOM_CONNECT extension auth, preferences, Reader ingestion, and activity."""

from datetime import datetime, timedelta, timezone
import hashlib
from html.parser import HTMLParser
import re
import secrets
from urllib.parse import urljoin, urlparse
from uuid import UUID

from fastapi import BackgroundTasks
import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.authentication.password import verify_password
from BACKEND.app.authentication.schemas import UserProfileResponse
from BACKEND.app.authentication.tokens import create_access_token
from BACKEND.app.core.config import get_settings
from BACKEND.app.models.user import User
from BLOOM_CONNECT.backend.config import ConnectSettings
from BLOOM_CONNECT.backend.exceptions import (
    ConnectSessionError,
    InvalidConnectInputError,
)
from BLOOM_CONNECT.backend.models import ConnectPreference, ConnectSession
from BLOOM_CONNECT.backend.repositories import (
    ConnectActivityRepository,
    ConnectPreferenceRepository,
    ConnectSessionRepository,
)
from BLOOM_CONNECT.backend.schemas import (
    ConnectActivityItemResponse,
    ConnectAuthResponse,
    ConnectCapabilitiesResponse,
    ConnectCapturedSourceItem,
    ConnectLibraryCategory,
    ConnectLibraryItemResponse,
    ConnectLoginRequest,
    ConnectLogoutRequest,
    ConnectPreferenceUpdateRequest,
    ConnectSessionExchangeRequest,
    ConnectSessionInfoResponse,
    ConnectUrlFetchRequest,
    ConnectUrlFetchResponse,
    ReaderIngestRequest,
)
from BLOOM_CONNECT.backend.validators import (
    sanitize_web_app_url,
    validate_extracted_text,
    validate_public_fetch_url,
    validate_source_url,
)
from BLOOM_LENS.backend.services import LensOrchestrationService
from BLOOM_NOTES.backend.services import NoteService
from BLOOM_QUIZ.backend.services import QuizService
from BLOOM_READER.backend.config import get_reader_settings
from BLOOM_READER.backend.models import Document, ExtractionJob
from BLOOM_READER.backend.services import DocumentService
from BLOOM_READER.backend.services.job_queue import ExtractionJobDispatcher
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService
from BLOOM_VISUAL.backend.services import VisualizationService
from BLOOM_WORDS.backend.services import VocabularyService
from FILE_STORAGE.storage_adapters import StorageAdapter
from SHARED.errors import AuthenticationError

_SAFE_TITLE_CHARS_RE = re.compile(r"[^A-Za-z0-9._-]+")


class _SyncExtractionDispatcher(ExtractionJobDispatcher):
    """Runs small UTF-8 webpage ingest extraction synchronously so captured sources are immediately usable."""

    def dispatch(self, job_id: UUID, runner, **kwargs) -> None:
        runner(job_id, **kwargs)


class _SafeHtmlTextExtractor(HTMLParser):
    """Lightweight HTML parser stripping boilerplate/script tags to recover readable educational text."""

    _SKIP_TAGS = {
        "script",
        "style",
        "noscript",
        "nav",
        "header",
        "footer",
        "aside",
        "form",
        "svg",
        "iframe",
    }
    _BLOCK_TAGS = {
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "li",
        "blockquote",
        "td",
        "th",
        "pre",
        "article",
        "section",
    }

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._skip_depth = 0
        self._in_title = False
        self.title_parts: list[str] = []
        self._current_block: list[str] = []
        self.blocks: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t in self._SKIP_TAGS:
            self._skip_depth += 1
            return
        if t == "title" and self._skip_depth == 0:
            self._in_title = True
        if t in self._BLOCK_TAGS and self._skip_depth == 0:
            self._flush_block()

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in self._SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1
            return
        if t == "title":
            self._in_title = False
        if t in self._BLOCK_TAGS and self._skip_depth == 0:
            self._flush_block()

    def handle_data(self, data: str) -> None:
        if self._skip_depth > 0:
            return
        if self._in_title:
            self.title_parts.append(data)
            return
        if data.strip():
            self._current_block.append(data)

    def _flush_block(self) -> None:
        if self._current_block:
            line = re.sub(r"\s+", " ", " ".join(self._current_block)).strip()
            if line:
                self.blocks.append(line)
            self._current_block = []

    def finalize(self) -> tuple[str, str]:
        self._flush_block()
        title = re.sub(r"\s+", " ", "".join(self.title_parts)).strip()
        deduped: list[str] = []
        for b in self.blocks:
            if not deduped or deduped[-1] != b:
                deduped.append(b)
        return title, "\n\n".join(deduped).strip()


def _hash_refresh_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


class ConnectAuthService:
    """Manages extension sessions using central LEXI BLOOM User accounts and JWTs."""

    def __init__(self, db: Session, settings: ConnectSettings) -> None:
        self._db = db
        self._settings = settings
        self._sessions = ConnectSessionRepository(db)

    def _issue_session(
        self,
        *,
        user: User,
        device_label: str,
        extension_version: str,
    ) -> ConnectAuthResponse:
        backend_settings = get_settings()
        raw_refresh = secrets.token_urlsafe(48)
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(days=self._settings.refresh_token_expire_days)

        session = ConnectSession(
            user_id=user.id,
            refresh_token_hash=_hash_refresh_token(raw_refresh),
            device_label=device_label.strip() or "Chrome Extension",
            extension_version=extension_version.strip() or self._settings.extension_version,
            last_active_at=now,
            expires_at=expires_at,
        )
        self._sessions.create(session)
        self._db.commit()
        self._db.refresh(session)

        access_token = create_access_token(user_id=user.id, email=user.email)
        return ConnectAuthResponse(
            access_token=access_token,
            refresh_token=raw_refresh,
            expires_in_minutes=backend_settings.access_token_expire_minutes,
            session=ConnectSessionInfoResponse.model_validate(session),
            user=UserProfileResponse.model_validate(user),
        )

    def login_extension(self, payload: ConnectLoginRequest) -> ConnectAuthResponse:
        email = payload.email.strip().lower()
        user = self._db.scalar(select(User).where(User.email == email))
        if user is None or not verify_password(payload.password, user.password_hash):
            raise AuthenticationError("Invalid email or password.")
        if not user.is_active:
            raise AuthenticationError("This account has been deactivated.")
        return self._issue_session(
            user=user,
            device_label=payload.device_label,
            extension_version=payload.extension_version,
        )

    def exchange_authenticated_user(
        self, *, user_id: UUID, payload: ConnectSessionExchangeRequest
    ) -> ConnectAuthResponse:
        user = self._db.get(User, user_id)
        if user is None or not user.is_active:
            raise AuthenticationError("User account is inactive or no longer exists.")
        return self._issue_session(
            user=user,
            device_label=payload.device_label,
            extension_version=payload.extension_version,
        )

    def refresh_session(self, raw_refresh_token: str) -> ConnectAuthResponse:
        token_hash = _hash_refresh_token(raw_refresh_token.strip())
        session = self._sessions.get_by_token_hash(token_hash)
        if session is None or session.revoked_at is not None:
            raise ConnectSessionError(
                "Extension session was not found or has been signed out."
            )

        now = datetime.now(timezone.utc)
        if _ensure_utc(session.expires_at) <= now:
            raise ConnectSessionError(
                "Extension session expired. Please sign in again."
            )

        user = self._db.get(User, session.user_id)
        if user is None or not user.is_active:
            raise ConnectSessionError("Account is inactive or unavailable.")

        # Rotate opaque refresh token on every refresh
        new_raw_refresh = secrets.token_urlsafe(48)
        session.refresh_token_hash = _hash_refresh_token(new_raw_refresh)
        session.last_active_at = now
        session.expires_at = now + timedelta(
            days=self._settings.refresh_token_expire_days
        )
        self._db.commit()
        self._db.refresh(session)

        backend_settings = get_settings()
        access_token = create_access_token(user_id=user.id, email=user.email)
        return ConnectAuthResponse(
            access_token=access_token,
            refresh_token=new_raw_refresh,
            expires_in_minutes=backend_settings.access_token_expire_minutes,
            session=ConnectSessionInfoResponse.model_validate(session),
            user=UserProfileResponse.model_validate(user),
        )

    def list_sessions(self, *, user_id: UUID) -> list[ConnectSession]:
        return self._sessions.list_active_for_user(user_id)

    def logout_session(
        self, *, user_id: UUID, payload: ConnectLogoutRequest
    ) -> None:
        now = datetime.now(timezone.utc)
        if payload.session_id is not None:
            target = self._sessions.get_by_id_for_user(
                session_id=payload.session_id, user_id=user_id
            )
            if target is not None and target.revoked_at is None:
                target.revoked_at = now
                self._db.commit()
            return

        if payload.refresh_token:
            target = self._sessions.get_by_token_hash(
                _hash_refresh_token(payload.refresh_token.strip())
            )
            if (
                target is not None
                and target.user_id == user_id
                and target.revoked_at is None
            ):
                target.revoked_at = now
                self._db.commit()
            return

        for session in self._sessions.list_active_for_user(user_id):
            session.revoked_at = now
        self._db.commit()


class ConnectPreferenceService:
    def __init__(self, db: Session, settings: ConnectSettings) -> None:
        self._db = db
        self._settings = settings
        self._repo = ConnectPreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> ConnectPreference:
        pref = self._repo.get_by_user(user_id)
        if pref is None:
            pref = ConnectPreference(
                user_id=user_id,
                web_app_base_url=self._settings.default_web_app_url.rstrip("/"),
            )
            self._repo.create(pref)
            self._db.commit()
            self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: ConnectPreferenceUpdateRequest
    ) -> ConnectPreference:
        pref = self.get_preferences(user_id=user_id)
        if payload.font_family is not None:
            pref.font_family = payload.font_family
        if payload.font_size is not None:
            pref.font_size = payload.font_size
        if payload.line_spacing is not None:
            pref.line_spacing = payload.line_spacing
        if payload.letter_spacing is not None:
            pref.letter_spacing = payload.letter_spacing
        if payload.word_spacing is not None:
            pref.word_spacing = payload.word_spacing
        if payload.theme is not None:
            pref.theme = payload.theme
        if payload.default_simplification_mode is not None:
            pref.default_simplification_mode = payload.default_simplification_mode
        if payload.preferred_speech_rate is not None:
            pref.preferred_speech_rate = payload.preferred_speech_rate
        if payload.clear_selected_voice:
            pref.selected_voice_uri = None
        elif payload.selected_voice_uri is not None:
            pref.selected_voice_uri = payload.selected_voice_uri
        if payload.allow_page_extraction is not None:
            pref.allow_page_extraction = payload.allow_page_extraction
        if payload.save_history_in_app is not None:
            pref.save_history_in_app = payload.save_history_in_app
        if payload.open_links_in_new_tab is not None:
            pref.open_links_in_new_tab = payload.open_links_in_new_tab
        if payload.web_app_base_url is not None:
            pref.web_app_base_url = sanitize_web_app_url(payload.web_app_base_url)

        pref.updated_at = datetime.now(timezone.utc)
        self._db.commit()
        self._db.refresh(pref)
        return pref


class ConnectIntegrationService:
    """Validates webpage captures and delegates to existing LEXI BLOOM services."""

    def __init__(
        self,
        *,
        db: Session,
        settings: ConnectSettings,
        storage: StorageAdapter,
        session_factory: sessionmaker[Session],
    ) -> None:
        self._db = db
        self._settings = settings
        self._storage = storage
        self._session_factory = session_factory
        self._activity = ConnectActivityRepository(db)

    def get_capabilities(self) -> ConnectCapabilitiesResponse:
        return ConnectCapabilitiesResponse(
            extension_version=self._settings.extension_version,
            min_chrome_version=self._settings.min_chrome_version,
            max_selection_chars=self._settings.max_selection_chars,
            max_page_chars=self._settings.max_page_chars,
            supported_themes=["cream", "paper", "mint", "high_contrast"],
            supported_simplification_modes=["simple", "very_simple", "balanced"],
            supported_lens_presets=[
                "quick_understanding",
                "complete_learning_pack",
                "exam_preparation",
                "visual_learning",
                "reading_support",
                "custom",
            ],
            privacy_summary=(
                "BLOOM CONNECT only extracts selected text or webpage content when you explicitly trigger an action. "
                "Passwords, editable form inputs, and browsing history are never collected or transmitted."
            ),
        )

    def ingest_webpage_to_reader(
        self,
        *,
        user_id: UUID,
        payload: ReaderIngestRequest,
        background_tasks: BackgroundTasks,
    ) -> tuple[Document, ExtractionJob]:
        safe_url = validate_source_url(payload.source_url)
        cleaned_text = validate_extracted_text(
            payload.content,
            mode=payload.source_mode,
            settings=self._settings,
        )
        title = payload.title.strip()[:160]
        slug = _SAFE_TITLE_CHARS_RE.sub("_", title).strip("._-") or "webpage"
        filename = f"{slug[:60]}.txt"

        document_body = (
            f"Title: {title}\n"
            f"Source URL: {safe_url}\n"
            f"Capture Mode: {payload.source_mode}\n\n"
            f"{cleaned_text}\n"
        ).encode("utf-8")

        doc_service = DocumentService(
            db=self._db,
            storage=self._storage,
            session_factory=self._session_factory,
            settings=get_reader_settings(),
        )
        dispatcher = _SyncExtractionDispatcher()
        doc, job = doc_service.upload_document(
            user_id=user_id,
            filename=filename,
            content_type="text/plain",
            data=document_body,
            dispatcher=dispatcher,
        )
        self._db.refresh(doc)
        self._db.refresh(job)
        meta = dict(doc.processing_metadata or {})
        meta["connect_source"] = {
            "source_url": safe_url,
            "page_title": title,
            "source_mode": payload.source_mode,
            "source_type": (payload.source_type or "webpage")[:48],
            "adapter_id": (payload.adapter_id or "")[:64] or None,
        }
        doc.processing_metadata = meta
        self._db.commit()
        self._db.refresh(doc)
        return doc, job

    def fetch_safe_webpage_url(
        self,
        *,
        user_id: UUID,
        payload: ConnectUrlFetchRequest,
        background_tasks: BackgroundTasks,
    ) -> ConnectUrlFetchResponse:
        current_url = validate_public_fetch_url(payload.url)
        warnings: list[str] = []
        raw_bytes = b""
        content_type = ""

        try:
            with httpx.Client(
                timeout=8.0,
                follow_redirects=False,
                trust_env=False,
                headers={"User-Agent": "LEXI-BLOOM-CONNECT/2.0 (+accessible-reader)"},
            ) as client:
                for _ in range(4):
                    resp = client.get(current_url)
                    if resp.status_code in {301, 302, 303, 307, 308}:
                        loc = resp.headers.get("location")
                        if not loc:
                            break
                        current_url = validate_public_fetch_url(urljoin(current_url, loc))
                        continue
                    resp.raise_for_status()
                    content_type = (resp.headers.get("content-type") or "").lower()
                    raw_bytes = resp.content[:260_000]
                    break
        except InvalidConnectInputError:
            raise
        except httpx.HTTPError as exc:
            raise InvalidConnectInputError(
                f"Could not retrieve that webpage safely ({exc.__class__.__name__}). If it requires login or blocks automated fetches, use the Chrome extension or paste the text."
            ) from exc

        if not any(t in content_type for t in ("text/html", "text/plain", "application/xhtml+xml")):
            raise InvalidConnectInputError(
                "Only public HTML or plain-text webpages can be fetched by URL. For PDFs or protected pages, use BLOOM READER upload or the Chrome extension."
            )

        decoded = raw_bytes.decode("utf-8", errors="replace")
        domain = urlparse(current_url).hostname or ""
        if "text/plain" in content_type:
            title = domain or "Webpage Text"
            text = decoded.strip()
        else:
            parser = _SafeHtmlTextExtractor()
            parser.feed(decoded)
            parser.close()
            parsed_title, text = parser.finalize()
            title = parsed_title or domain or "Extracted Webpage"

        cleaned = validate_extracted_text(
            text, mode="full_page", settings=self._settings
        )
        if len(raw_bytes) >= 260_000:
            warnings.append("Webpage HTML exceeded 260KB and was partially clipped.")

        doc_id: UUID | None = None
        if payload.save_to_reader:
            doc, _job = self.ingest_webpage_to_reader(
                user_id=user_id,
                payload=ReaderIngestRequest(
                    title=title[:200],
                    source_url=current_url,
                    content=cleaned,
                    source_mode="full_page",
                    source_type="webpage",
                    adapter_id="server_url_fetch",
                ),
                background_tasks=background_tasks,
            )
            doc_id = doc.id

        return ConnectUrlFetchResponse(
            title=title[:200],
            source_url=current_url,
            domain=domain,
            content=cleaned,
            character_count=len(cleaned),
            warnings=warnings,
            document_id=doc_id,
        )

    def list_captured_sources(
        self, *, user_id: UUID, limit: int = 15
    ) -> list[ConnectCapturedSourceItem]:
        return self._activity.list_captured_sources(user_id=user_id, limit=limit)

    def list_library(
        self, *, user_id: UUID, limit_per_category: int = 12
    ) -> list[ConnectLibraryItemResponse]:
        return self._activity.list_library(
            user_id=user_id, limit_per_category=limit_per_category
        )

    def delete_library_item(
        self,
        *,
        user_id: UUID,
        category: ConnectLibraryCategory,
        item_id: UUID,
    ) -> None:
        if category in {"captured_webpages", "reader_documents"}:
            DocumentService(
                db=self._db,
                storage=self._storage,
                session_factory=self._session_factory,
                settings=get_reader_settings(),
            ).delete_document(document_id=item_id, user_id=user_id)
            return
        if category == "simplifications":
            SimplifyHistoryService(self._db).delete_result(
                result_id=item_id, user_id=user_id
            )
            return
        if category == "visuals":
            VisualizationService(
                db=self._db, storage=self._storage
            ).delete_visualization(visualization_id=item_id, user_id=user_id)
            return
        if category == "quizzes":
            QuizService(db=self._db).delete_quiz(quiz_id=item_id, user_id=user_id)
            return
        if category == "vocabulary":
            VocabularyService(db=self._db).delete_entry(entry_id=item_id, user_id=user_id)
            return
        if category == "notes":
            NoteService(db=self._db).delete_note(note_id=item_id, user_id=user_id)
            return
        if category == "learning_packs":
            LensOrchestrationService(
                db=self._db,
                session_factory=self._session_factory,
                storage=self._storage,
            ).delete_job(job_id=item_id, user_id=user_id)
            return
        raise InvalidConnectInputError(f"Unsupported library category '{category}'.")

    def list_recent_activity(
        self, *, user_id: UUID, limit: int = 12
    ) -> list[ConnectActivityItemResponse]:
        return self._activity.list_recent(user_id=user_id, limit=limit)


__all__ = [
    "ConnectAuthService",
    "ConnectIntegrationService",
    "ConnectPreferenceService",
]

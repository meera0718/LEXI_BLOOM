"""Shared pytest fixtures for BLOOM_READER backend test suites."""

from collections.abc import Generator
import io
import os
from pathlib import Path
from uuid import uuid4

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from docx import Document as DocxDocument
from fastapi.testclient import TestClient
import pymupdf as fitz
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.util import Inches
import pytest
from sqlalchemy import event
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.authentication import create_access_token, hash_password
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db, get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
from BACKEND.app.models import User
import BLOOM_READER.backend.models  # noqa: F401
from BLOOM_READER.backend.config import ReaderSettings
from BLOOM_READER.backend.dependencies import (
    get_db_session_factory,
    get_ocr_provider,
)
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider
from BLOOM_READER.backend.types import OCRResult
from FILE_STORAGE.storage_adapters import LocalPrivateStorageAdapter


class ControlledTestOCRProvider(OCRProvider):
    """Deterministic OCR provider for controlled unit/API testing without paid APIs."""

    engine_name = "tesseract-controlled-fixture"

    def __init__(self, *, available: bool = True, text: str = "OCR extracted educational text.", confidence: float | None = 94.5) -> None:
        self._available = available
        self._text = text
        self._confidence = confidence

    def is_available(self) -> bool:
        return self._available

    def available_languages(self) -> set[str]:
        return {"eng"} if self._available else set()

    def extract_text(self, image: Image.Image, *, language: str = "eng") -> OCRResult:
        if not self._available:
            from BLOOM_READER.backend.exceptions import OCRUnavailable

            raise OCRUnavailable("Controlled test OCR engine marked unavailable.")
        return OCRResult(
            text=self._text,
            engine=self.engine_name,
            language=language,
            confidence=self._confidence,
            metadata={"image_width": image.size[0], "image_height": image.size[1]},
        )


@pytest.fixture()
def reader_settings() -> ReaderSettings:
    return ReaderSettings(
        max_upload_size_bytes=2 * 1024 * 1024,
        max_pdf_pages=20,
        max_pptx_slides=20,
        max_image_pixels=2_000_000,
        max_image_dimension=2000,
        pdf_min_meaningful_chars_per_page=20,
    )


@pytest.fixture()
def tmp_storage(tmp_path: Path) -> LocalPrivateStorageAdapter:
    return LocalPrivateStorageAdapter(
        root_dir=tmp_path / "uploads",
        temp_dir=tmp_path / "temporary",
    )


@pytest.fixture()
def db_session_factory(tmp_path: Path) -> Generator[sessionmaker[Session], None, None]:
    db_file = tmp_path / "test_bloom_reader.db"
    engine = build_engine(f"sqlite:///{db_file}")

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_conn, _conn_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    try:
        yield factory
    finally:
        engine.dispose()


@pytest.fixture()
def db_session(db_session_factory: sessionmaker[Session]) -> Generator[Session, None, None]:
    session = db_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def user_a(db_session: Session) -> User:
    user = User(
        id=uuid4(),
        email=f"student_a_{uuid4().hex[:8]}@lexibloom.test",
        password_hash=hash_password("StrongStudentPass123!"),
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def user_b(db_session: Session) -> User:
    user = User(
        id=uuid4(),
        email=f"student_b_{uuid4().hex[:8]}@lexibloom.test",
        password_hash=hash_password("StrongStudentPass123!"),
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def auth_headers_a(user_a: User) -> dict[str, str]:
    get_settings.cache_clear()
    token = create_access_token(user_id=user_a.id, email=user_a.email)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def auth_headers_b(user_b: User) -> dict[str, str]:
    get_settings.cache_clear()
    token = create_access_token(user_id=user_b.id, email=user_b.email)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def controlled_ocr() -> ControlledTestOCRProvider:
    return ControlledTestOCRProvider()


@pytest.fixture()
def client(
    db_session: Session,
    db_session_factory: sessionmaker[Session],
    tmp_storage: LocalPrivateStorageAdapter,
    controlled_ocr: ControlledTestOCRProvider,
) -> Generator[TestClient, None, None]:
    upload_rate_limiter.reset()
    app = create_app()

    def _override_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_db_session_factory] = lambda: db_session_factory
    app.dependency_overrides[get_storage_adapter] = lambda: tmp_storage
    app.dependency_overrides[get_ocr_provider] = lambda: controlled_ocr

    with TestClient(app) as tc:
        yield tc


# ---------------------------------------------------------------------------
# Controlled synthetic document fixture builders (non-PII)
# ---------------------------------------------------------------------------

def make_text_pdf(pages_text: list[str]) -> bytes:
    doc = fitz.open()
    for text in pages_text:
        page = doc.new_page()
        if text:
            page.insert_text((72, 72), text)
    return doc.tobytes()


def make_image_bytes(
    fmt: str = "PNG",
    size: tuple[int, int] = (400, 160),
    text: str = "Sample Educational Text",
    exif_orientation: int | None = None,
) -> bytes:
    img = Image.new("RGB", size, color="white")
    draw = ImageDraw.Draw(img)
    draw.text((20, 50), text, fill="black")
    buf = io.BytesIO()
    save_kwargs = {}
    if exif_orientation is not None and fmt.upper() in ("JPEG", "JPG", "PNG"):
        exif = img.getexif()
        exif[274] = exif_orientation
        save_kwargs["exif"] = exif.tobytes()
    img.save(buf, format="JPEG" if fmt.upper() == "JPG" else fmt.upper(), **save_kwargs)
    return buf.getvalue()


def make_scanned_pdf(page_count: int = 1) -> bytes:
    doc = fitz.open()
    img_bytes = make_image_bytes("PNG", (600, 300), "Scanned page content")
    for _ in range(page_count):
        page = doc.new_page()
        page.insert_image(fitz.Rect(50, 50, 550, 350), stream=img_bytes)
    return doc.tobytes()


def make_mixed_pdf() -> bytes:
    doc = fitz.open()
    p1 = doc.new_page()
    p1.insert_text((72, 72), "Page one has native extractable educational text about biology.")
    p2 = doc.new_page()
    img_bytes = make_image_bytes("PNG", (600, 300), "Scanned page two")
    p2.insert_image(fitz.Rect(50, 50, 550, 350), stream=img_bytes)
    return doc.tobytes()


def make_encrypted_pdf() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Confidential protected text")
    return doc.tobytes(
        encryption=fitz.PDF_ENCRYPT_AES_256,
        owner_pw="owner-secret",
        user_pw="user-secret",
    )


def make_docx_bytes(
    *,
    heading: str | None = None,
    paragraphs: list[str] | None = None,
    table_rows: list[list[str]] | None = None,
) -> bytes:
    doc = DocxDocument()
    if heading:
        doc.add_heading(heading, level=1)
    for para in paragraphs or []:
        doc.add_paragraph(para)
    if table_rows:
        cols = len(table_rows[0])
        table = doc.add_table(rows=len(table_rows), cols=cols)
        for r_idx, row in enumerate(table_rows):
            for c_idx, val in enumerate(row):
                table.cell(r_idx, c_idx).text = val
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def make_pptx_bytes(
    slides: list[dict[str, object]],
) -> bytes:
    prs = Presentation()
    for slide_spec in slides:
        layout = prs.slide_layouts[1] if slide_spec.get("title") else prs.slide_layouts[6]
        slide = prs.slides.add_slide(layout)
        if slide_spec.get("title") and slide.shapes.title:
            slide.shapes.title.text = str(slide_spec["title"])
        for idx, box_text in enumerate(slide_spec.get("text_boxes", [])):
            tb = slide.shapes.add_textbox(
                Inches(1), Inches(2 + idx), Inches(6), Inches(1)
            )
            tb.text_frame.text = str(box_text)
        table_data = slide_spec.get("table")
        if table_data:
            rows = len(table_data)
            cols = len(table_data[0])
            shape = slide.shapes.add_table(
                rows, cols, Inches(1), Inches(4), Inches(6), Inches(1.5)
            )
            for r_i, row in enumerate(table_data):
                for c_i, val in enumerate(row):
                    shape.table.cell(r_i, c_i).text = str(val)
    buf = io.BytesIO()
    prs.save(buf)
    return buf.getvalue()

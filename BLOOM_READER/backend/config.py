"""Configuration for the BLOOM_READER backend subsystem."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class ReaderSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    max_upload_size_bytes: int = Field(
        default=25 * 1024 * 1024,  # 25 MB
        alias="BLOOM_READER_MAX_UPLOAD_BYTES",
    )
    max_pdf_pages: int = Field(default=300, alias="BLOOM_READER_MAX_PDF_PAGES")
    max_pptx_slides: int = Field(default=300, alias="BLOOM_READER_MAX_PPTX_SLIDES")
    max_archive_uncompressed_bytes: int = Field(
        default=100 * 1024 * 1024,  # 100 MB zip-bomb defense for DOCX/PPTX
        alias="BLOOM_READER_MAX_ARCHIVE_UNCOMPRESSED_BYTES",
    )
    max_archive_entries: int = Field(
        default=2000, alias="BLOOM_READER_MAX_ARCHIVE_ENTRIES"
    )
    max_image_pixels: int = Field(
        default=40_000_000,  # ~40 megapixels
        alias="BLOOM_READER_MAX_IMAGE_PIXELS",
    )
    max_image_dimension: int = Field(
        default=12000, alias="BLOOM_READER_MAX_IMAGE_DIMENSION"
    )
    pdf_min_meaningful_chars_per_page: int = Field(
        default=25, alias="BLOOM_READER_PDF_MIN_CHARS_PER_PAGE"
    )
    pdf_render_dpi: int = Field(default=220, alias="BLOOM_READER_PDF_RENDER_DPI")
    ocr_default_language: str = Field(default="eng", alias="BLOOM_READER_OCR_LANGUAGE")
    ocr_allowed_languages: str = Field(
        default="eng", alias="BLOOM_READER_OCR_ALLOWED_LANGUAGES"
    )
    ocr_timeout_seconds: int = Field(default=30, alias="BLOOM_READER_OCR_TIMEOUT_SECONDS")
    tesseract_cmd: str = Field(default="", alias="TESSERACT_CMD")
    tessdata_prefix: str = Field(default="", alias="TESSDATA_PREFIX")
    max_job_retries: int = Field(default=2, alias="BLOOM_READER_MAX_JOB_RETRIES")

    @property
    def allowed_ocr_languages_set(self) -> set[str]:
        return {lang.strip() for lang in self.ocr_allowed_languages.split(",") if lang.strip()}


@lru_cache(maxsize=1)
def get_reader_settings() -> ReaderSettings:
    return ReaderSettings()


__all__ = ["ReaderSettings", "get_reader_settings"]

"""Unit tests for TextNormalizer, storage safety, and preference validators."""

from pathlib import Path
from uuid import uuid4

import pytest

from BLOOM_READER.backend.exceptions import InvalidReadingPreference
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.validators import validate_reading_preference_values
from FILE_STORAGE.access_control import build_user_document_key, verify_storage_key_ownership
from FILE_STORAGE.storage_adapters import (
    LocalPrivateStorageAdapter,
    StorageOperationError,
)
from FILE_STORAGE.validation import UnconfiguredMalwareScanner, sanitize_filename


def test_text_normalizer_preserves_paragraphs_and_cleans_artifacts():
    normalizer = TextNormalizer()
    raw = "Chapter 1: Photosynthesis\r\n\r\nPlants   use   sunlight.\x00\r\n\r\n\r\n\r\nSecond paragraph."
    result = normalizer.normalize(raw)
    assert result == "Chapter 1: Photosynthesis\n\nPlants use sunlight.\n\nSecond paragraph."


def test_local_storage_blocks_traversal_and_scopes_to_user(tmp_path: Path):
    storage = LocalPrivateStorageAdapter(root_dir=tmp_path / "uploads", temp_dir=tmp_path / "temp")
    user_id = uuid4()
    doc_id = uuid4()
    key = build_user_document_key(user_id, doc_id, "txt")
    assert verify_storage_key_ownership(key, user_id)
    assert not verify_storage_key_ownership(key, uuid4())

    meta = storage.save_bytes(key, b"hello world", content_type="text/plain")
    assert meta.size_bytes == 11
    assert storage.read_bytes(key) == b"hello world"

    with pytest.raises(StorageOperationError):
        storage.save_bytes("../escape.txt", b"bad")

    with pytest.raises(StorageOperationError):
        storage.delete("../../outside.txt")

    assert storage.delete(key) is True
    assert storage.exists(key) is False


def test_filename_sanitization_and_unconfigured_malware_scanner():
    assert sanitize_filename("../../secret/notes (1).pdf") == "notes__1_.pdf"
    scan = UnconfiguredMalwareScanner().scan_bytes(b"abc")
    assert scan.scanner_configured is False
    assert scan.status == "not_scanned"


def test_reading_preference_validation_rejects_css_injection_and_out_of_range():
    validate_reading_preference_values(
        {"preferred_font_family": "OpenDyslexic", "font_size": 20, "text_color": "#112233"}
    )
    with pytest.raises(InvalidReadingPreference):
        validate_reading_preference_values({"text_color": "red; background:url(x)"})
    with pytest.raises(InvalidReadingPreference):
        validate_reading_preference_values({"preferred_font_family": "Comic;}</style>"})
    with pytest.raises(InvalidReadingPreference):
        validate_reading_preference_values({"font_size": 999})

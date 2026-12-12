"""Processor tests covering PDF, DOCX, TXT, PPTX, Images, and OCR error handling."""

import io
import zipfile

import pytest

from BLOOM_READER.backend.exceptions import (
    DocumentTooLarge,
    EncryptedDocumentUnsupported,
    InvalidDocumentFile,
    OCRUnavailable,
)
from BLOOM_READER.backend.processors import (
    DOCXProcessor,
    ImageProcessor,
    PDFProcessor,
    PPTXProcessor,
    TXTProcessor,
    TesseractOCRProvider,
)
from BLOOM_READER.backend.tests.conftest import (
    ControlledTestOCRProvider,
    make_docx_bytes,
    make_encrypted_pdf,
    make_image_bytes,
    make_mixed_pdf,
    make_pptx_bytes,
    make_scanned_pdf,
    make_text_pdf,
)
from SHARED.constants import DocumentFormat, ExtractionMethod, ExtractionStatus


# ---------------------------------------------------------------------------
# PDF TESTS
# ---------------------------------------------------------------------------

def test_pdf_normal_and_multipage(reader_settings):
    pdf = make_text_pdf([
        "Page one explains cellular respiration in living organisms.",
        "Page two explains mitochondrial ATP synthesis clearly.",
    ])
    res = PDFProcessor(settings=reader_settings).process(pdf)
    assert res.extraction_status == ExtractionStatus.COMPLETED
    assert res.page_count == 2
    assert res.ocr_used is False
    assert res.pages[0].page_number == 1
    assert "cellular respiration" in res.pages[0].normalized_text
    assert res.pages[1].page_number == 2
    assert "ATP synthesis" in res.pages[1].normalized_text


def test_pdf_scanned_runs_ocr(reader_settings):
    pdf = make_scanned_pdf(page_count=1)
    ocr = ControlledTestOCRProvider(text="Scanned textbook page OCR text.", confidence=92.0)
    res = PDFProcessor(settings=reader_settings, ocr_provider=ocr).process(pdf)
    assert res.extraction_status == ExtractionStatus.COMPLETED
    assert res.ocr_used is True
    assert res.pages[0].extraction_method == ExtractionMethod.OCR
    assert res.pages[0].ocr_confidence == 92.0
    assert "Scanned textbook page OCR text." in res.pages[0].normalized_text


def test_pdf_mixed_text_and_scanned(reader_settings):
    pdf = make_mixed_pdf()
    ocr = ControlledTestOCRProvider(text="OCR text from page two.", confidence=88.5)
    res = PDFProcessor(settings=reader_settings, ocr_provider=ocr).process(pdf)
    assert res.page_count == 2
    assert res.pages[0].extraction_method == ExtractionMethod.NATIVE_TEXT
    assert res.pages[0].ocr_used is False
    assert res.pages[1].extraction_method == ExtractionMethod.OCR
    assert res.pages[1].ocr_used is True
    assert res.extraction_method == ExtractionMethod.MIXED


def test_pdf_empty_corrupt_and_encrypted(reader_settings):
    # Blank page PDF with no text -> triggers OCR (returning empty text here -> NO_TEXT_FOUND)
    blank_pdf = make_text_pdf([""])
    empty_ocr = ControlledTestOCRProvider(text="", confidence=None)
    res = PDFProcessor(settings=reader_settings, ocr_provider=empty_ocr).process(blank_pdf)
    assert res.extraction_status == ExtractionStatus.NO_TEXT_FOUND
    assert res.pages[0].ocr_confidence is None

    with pytest.raises(InvalidDocumentFile):
        PDFProcessor(settings=reader_settings).process(b"%PDF-1.4\ncorrupt-payload")

    with pytest.raises(EncryptedDocumentUnsupported):
        PDFProcessor(settings=reader_settings).process(make_encrypted_pdf())


# ---------------------------------------------------------------------------
# DOCX TESTS
# ---------------------------------------------------------------------------

def test_docx_headings_tables_order_empty_and_corrupt():
    docx_bytes = make_docx_bytes(
        heading="Photosynthesis Overview",
        paragraphs=["Chloroplasts capture light energy."],
        table_rows=[["Stage", "Location"], ["Light reactions", "Thylakoid"]],
    )
    res = DOCXProcessor().process(docx_bytes)
    assert res.extraction_status == ExtractionStatus.COMPLETED
    assert "Photosynthesis Overview" in res.extracted_text
    assert "Light reactions | Thylakoid" in res.extracted_text
    assert res.processing_metadata["table_count"] == 1
    assert "Photosynthesis Overview" in res.processing_metadata["headings"]

    empty_res = DOCXProcessor().process(make_docx_bytes())
    assert empty_res.extraction_status == ExtractionStatus.NO_TEXT_FOUND

    with pytest.raises(InvalidDocumentFile):
        DOCXProcessor().process(b"PK\x03\x04not-a-valid-docx")


# ---------------------------------------------------------------------------
# TXT TESTS
# ---------------------------------------------------------------------------

def test_txt_encodings_empty_and_binary():
    utf8_res = TXTProcessor().process("Hello dyslexia-friendly world!\r\nSecond line.".encode("utf-8"))
    assert utf8_res.extraction_status == ExtractionStatus.COMPLETED
    assert utf8_res.processing_metadata["encoding"] == "utf-8-sig"

    cp1252_res = TXTProcessor().process("Caf\xe9 study guide — section 1".encode("cp1252"))
    assert cp1252_res.extraction_status == ExtractionStatus.COMPLETED
    assert cp1252_res.processing_metadata["encoding"] == "cp1252"
    assert "Café study guide" in cp1252_res.extracted_text

    utf16_res = TXTProcessor().process("Unicode UTF-16 study guide".encode("utf-16"))
    assert utf16_res.extraction_status == ExtractionStatus.COMPLETED
    assert utf16_res.processing_metadata["encoding"] == "utf-16"

    empty_res = TXTProcessor().process(b"   \n\t  ")
    assert empty_res.extraction_status == ExtractionStatus.NO_TEXT_FOUND

    with pytest.raises(InvalidDocumentFile):
        TXTProcessor().process(b"\x00\x01\x02\xff\xfe\x00binary")


# ---------------------------------------------------------------------------
# PPTX TESTS
# ---------------------------------------------------------------------------

def test_pptx_slides_headings_boxes_tables_empty_and_corrupt(reader_settings):
    pptx_bytes = make_pptx_bytes([
        {
            "title": "Newton's Laws",
            "text_boxes": ["First law: inertia."],
            "table": [["Symbol", "Meaning"], ["F", "Force"]],
        },
        {
            "title": "Second Law",
            "text_boxes": ["Force equals mass times acceleration."],
        },
    ])
    res = PPTXProcessor(settings=reader_settings).process(pptx_bytes)
    assert res.extraction_status == ExtractionStatus.COMPLETED
    assert res.page_count == 2
    assert res.pages[0].section_id == "slide-1"
    assert "Newton's Laws" in res.pages[0].normalized_text
    assert "F | Force" in res.pages[0].normalized_text
    assert res.pages[1].section_id == "slide-2"

    empty_res = PPTXProcessor(settings=reader_settings).process(make_pptx_bytes([]))
    assert empty_res.extraction_status == ExtractionStatus.NO_TEXT_FOUND

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("random.txt", "broken")
    with pytest.raises(InvalidDocumentFile):
        PPTXProcessor(settings=reader_settings).process(buf.getvalue())


# ---------------------------------------------------------------------------
# IMAGE & OCR TESTS
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("fmt,doc_fmt", [("JPG", DocumentFormat.JPG), ("JPEG", DocumentFormat.JPEG), ("PNG", DocumentFormat.PNG)])
def test_image_formats_and_ocr_success(reader_settings, fmt, doc_fmt):
    img_bytes = make_image_bytes(fmt=fmt, size=(420, 200))
    ocr = ControlledTestOCRProvider(text="Image OCR lesson content", confidence=91.2)
    res = ImageProcessor(settings=reader_settings, ocr_provider=ocr).process(
        img_bytes, source_format=doc_fmt
    )
    assert res.extraction_status == ExtractionStatus.COMPLETED
    assert res.pages[0].ocr_used is True
    assert res.pages[0].ocr_confidence == 91.2
    assert "Image OCR lesson content" in res.extracted_text


def test_image_rotated_exif_corrupt_oversized_and_ocr_unavailable(reader_settings):
    rotated = make_image_bytes(fmt="JPEG", size=(300, 150), exif_orientation=6)
    ocr = ControlledTestOCRProvider(text="Oriented text")
    res = ImageProcessor(settings=reader_settings, ocr_provider=ocr).process(
        rotated, source_format=DocumentFormat.JPEG
    )
    # EXIF orientation 6 swaps 300x150 -> 150x300
    assert res.processing_metadata["oriented_width"] == 150
    assert res.processing_metadata["oriented_height"] == 300

    with pytest.raises(InvalidDocumentFile):
        ImageProcessor(settings=reader_settings, ocr_provider=ocr).process(
            b"\x89PNG\r\n\x1a\ncorrupt", source_format=DocumentFormat.PNG
        )

    huge = make_image_bytes(fmt="PNG", size=(2500, 100))
    with pytest.raises(DocumentTooLarge):
        ImageProcessor(settings=reader_settings, ocr_provider=ocr).process(
            huge, source_format=DocumentFormat.PNG
        )

    unavailable_ocr = ControlledTestOCRProvider(available=False)
    with pytest.raises(OCRUnavailable):
        ImageProcessor(settings=reader_settings, ocr_provider=unavailable_ocr).process(
            make_image_bytes("PNG"), source_format=DocumentFormat.PNG
        )

    # Also test real TesseractOCRProvider when executable is absent/invalid
    missing_tesseract = TesseractOCRProvider(
        reader_settings.model_copy(update={"tesseract_cmd": "nonexistent_tesseract_binary_xyz"})
    )
    assert missing_tesseract.is_available() is False
    with pytest.raises(OCRUnavailable):
        ImageProcessor(settings=reader_settings, ocr_provider=missing_tesseract).process(
            make_image_bytes("PNG"), source_format=DocumentFormat.PNG
        )

"""DOCX extraction processor preserving headings, tables, and logical reading order."""

import io

from docx import Document as DocxDocument
from docx.oxml.table import CT_Tbl
from docx.oxml.text.paragraph import CT_P
from docx.table import Table
from docx.text.paragraph import Paragraph

from BLOOM_READER.backend.exceptions import InvalidDocumentFile
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.types import ExtractedPageSection, StructuredExtractionResult
from BLOOM_READER.backend.utils.text_utils import make_section_id
from SHARED.constants import DocumentFormat, ExtractionMethod, ExtractionStatus


class DOCXProcessor:
    """Extracts paragraphs, headings, and tables from DOCX files in reading order."""

    def __init__(self, normalizer: TextNormalizer | None = None) -> None:
        self._normalizer = normalizer or TextNormalizer()

    def process(self, data: bytes) -> StructuredExtractionResult:
        try:
            doc = DocxDocument(io.BytesIO(data))
        except Exception as exc:
            raise InvalidDocumentFile("DOCX document is corrupted or unreadable.") from exc

        blocks: list[str] = []
        headings: list[str] = []
        paragraph_count = 0
        table_count = 0

        for child in doc.element.body.iterchildren():
            if isinstance(child, CT_P):
                para = Paragraph(child, doc)
                text = para.text.strip()
                if text:
                    paragraph_count += 1
                    style_name = para.style.name if para.style and para.style.name else ""
                    if style_name.lower().startswith("heading"):
                        headings.append(text)
                    blocks.append(text)
            elif isinstance(child, CT_Tbl):
                table = Table(child, doc)
                table_lines: list[str] = []
                for row in table.rows:
                    cells = [cell.text.strip() for cell in row.cells]
                    if any(cells):
                        table_lines.append(" | ".join(cells))
                if table_lines:
                    table_count += 1
                    blocks.append("\n".join(table_lines))

        raw_text = "\n\n".join(blocks)
        normalized = self._normalizer.normalize(raw_text)

        metadata = {
            "paragraph_count": paragraph_count,
            "table_count": table_count,
            "headings": headings,
            "title": doc.core_properties.title or None,
            "author": doc.core_properties.author or None,
        }

        if not normalized:
            return StructuredExtractionResult(
                source_format=DocumentFormat.DOCX,
                extraction_status=ExtractionStatus.NO_TEXT_FOUND,
                pages=[
                    ExtractedPageSection(
                        page_number=1,
                        section_id=make_section_id("section", 1),
                        raw_text="",
                        normalized_text="",
                        extraction_method=ExtractionMethod.NONE,
                        warnings=["DOCX document contains no extractable text."],
                        metadata=metadata,
                    )
                ],
                warnings=["DOCX document contains no extractable text."],
                processing_metadata=metadata,
            )

        return StructuredExtractionResult(
            source_format=DocumentFormat.DOCX,
            extraction_status=ExtractionStatus.COMPLETED,
            pages=[
                ExtractedPageSection(
                    page_number=1,
                    section_id=make_section_id("section", 1),
                    raw_text=raw_text,
                    normalized_text=normalized,
                    extraction_method=ExtractionMethod.NATIVE_TEXT,
                    metadata=metadata,
                )
            ],
            processing_metadata=metadata,
        )


__all__ = ["DOCXProcessor"]

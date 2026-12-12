"""PPTX extraction processor preserving slide boundaries, titles, text boxes, and tables."""

import io

from pptx import Presentation

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import DocumentTooLarge, InvalidDocumentFile
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.types import ExtractedPageSection, StructuredExtractionResult
from BLOOM_READER.backend.utils.text_utils import make_section_id
from SHARED.constants import DocumentFormat, ExtractionMethod, ExtractionStatus


class PPTXProcessor:
    """Extracts slide-by-slide content from PPTX presentations."""

    def __init__(
        self,
        *,
        settings: ReaderSettings | None = None,
        normalizer: TextNormalizer | None = None,
    ) -> None:
        self._settings = settings or get_reader_settings()
        self._normalizer = normalizer or TextNormalizer()

    def process(self, data: bytes) -> StructuredExtractionResult:
        try:
            prs = Presentation(io.BytesIO(data))
        except Exception as exc:
            raise InvalidDocumentFile("PPTX presentation is corrupted or unreadable.") from exc

        total_slides = len(prs.slides)
        if total_slides > self._settings.max_pptx_slides:
            raise DocumentTooLarge(
                f"PPTX slide count ({total_slides}) exceeds limit of {self._settings.max_pptx_slides}."
            )

        if total_slides == 0:
            return StructuredExtractionResult(
                source_format=DocumentFormat.PPTX,
                extraction_status=ExtractionStatus.NO_TEXT_FOUND,
                pages=[],
                warnings=["PPTX presentation contains zero slides."],
                processing_metadata={"slide_count": 0},
            )

        pages: list[ExtractedPageSection] = []
        for idx, slide in enumerate(prs.slides, start=1):
            slide_title = (
                slide.shapes.title.text.strip()
                if slide.shapes.title and slide.shapes.title.has_text_frame
                else ""
            )
            title_shape_id = slide.shapes.title.shape_id if slide.shapes.title else None

            chunks: list[str] = []
            if slide_title:
                chunks.append(slide_title)

            sorted_shapes = sorted(
                slide.shapes,
                key=lambda s: (
                    s.top if s.top is not None else 0,
                    s.left if s.left is not None else 0,
                ),
            )
            for shape in sorted_shapes:
                if title_shape_id is not None and shape.shape_id == title_shape_id:
                    continue
                if shape.has_text_frame:
                    para_texts = [
                        p.text.strip()
                        for p in shape.text_frame.paragraphs
                        if p.text.strip()
                    ]
                    if para_texts:
                        chunks.append("\n".join(para_texts))
                if shape.has_table:
                    row_lines: list[str] = []
                    for row in shape.table.rows:
                        cells = [cell.text.strip() for cell in row.cells]
                        if any(cells):
                            row_lines.append(" | ".join(cells))
                    if row_lines:
                        chunks.append("\n".join(row_lines))

            raw_slide = "\n\n".join(chunks)
            norm_slide = self._normalizer.normalize(raw_slide)
            pages.append(
                ExtractedPageSection(
                    page_number=idx,
                    section_id=make_section_id("slide", idx),
                    raw_text=raw_slide,
                    normalized_text=norm_slide,
                    extraction_method=(
                        ExtractionMethod.NATIVE_TEXT
                        if norm_slide
                        else ExtractionMethod.NONE
                    ),
                    metadata={"slide_title": slide_title or None},
                )
            )

        has_text = any(bool(p.normalized_text) for p in pages)
        warnings = [] if has_text else ["PPTX presentation contains no extractable text."]
        return StructuredExtractionResult(
            source_format=DocumentFormat.PPTX,
            extraction_status=(
                ExtractionStatus.COMPLETED if has_text else ExtractionStatus.NO_TEXT_FOUND
            ),
            pages=pages,
            warnings=warnings,
            processing_metadata={"slide_count": total_slides},
        )


__all__ = ["PPTXProcessor"]

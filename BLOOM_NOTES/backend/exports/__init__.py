"""Server-side PDF, DOCX, Markdown, and TXT exporters for BLOOM_NOTES."""

from html import unescape
from html.parser import HTMLParser
import io
from textwrap import wrap

import docx
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from BLOOM_NOTES.backend.models import Note
from BLOOM_NOTES.backend.types import NoteExportFormat


class _BlockHTMLParser(HTMLParser):
    """Lightweight block extractor preserving headings, lists, quotes, and paragraphs."""

    def __init__(self) -> None:
        super().__init__()
        self.blocks: list[tuple[str, str]] = []
        self._current_tag: str | None = None
        self._buffer: list[str] = []
        self._list_kind: str = "ul"
        self._ol_counter: int = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        if tag in {"ul", "ol"}:
            self._flush()
            self._list_kind = tag
            self._ol_counter = 0
        elif tag in {"h1", "h2", "h3", "h4", "p", "li", "blockquote", "pre"}:
            self._flush()
            self._current_tag = tag
            if tag == "li":
                self._ol_counter += 1
        elif tag == "br" and self._current_tag:
            self._buffer.append("\n")

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in {"h1", "h2", "h3", "h4", "p", "li", "blockquote", "pre"}:
            self._flush()
            self._current_tag = None

    def handle_data(self, data: str) -> None:
        if data:
            self._buffer.append(data)

    def _flush(self) -> None:
        text = unescape("".join(self._buffer)).strip()
        self._buffer.clear()
        if not text:
            return
        tag = self._current_tag or "p"
        if tag == "li":
            kind = f"li_{self._list_kind}_{self._ol_counter}"
            self.blocks.append((kind, text))
        else:
            self.blocks.append((tag, text))

    def finish(self) -> list[tuple[str, str]]:
        self._flush()
        return self.blocks


def _parse_note_blocks(note: Note) -> list[tuple[str, str]]:
    fmt = (note.content_format or "html").lower()
    raw = note.content or ""
    if fmt == "html" and "<" in raw and ">" in raw:
        parser = _BlockHTMLParser()
        parser.feed(raw)
        parser.close()
        blocks = parser.finish()
        if blocks:
            return blocks
    return [("p", line.strip()) for line in raw.splitlines() if line.strip()]


def export_note_markdown(note: Note) -> bytes:
    blocks = _parse_note_blocks(note)
    lines: list[str] = [f"# {note.title}", ""]
    if note.description:
        lines.extend([f"> {note.description}", ""])
    lines.extend([f"_Template: {note.template_type}_", ""])

    for kind, text in blocks:
        if kind == "h1":
            lines.extend([f"# {text}", ""])
        elif kind == "h2":
            lines.extend([f"## {text}", ""])
        elif kind in {"h3", "h4"}:
            lines.extend([f"### {text}", ""])
        elif kind.startswith("li_ol_"):
            num = kind.split("_")[-1]
            lines.append(f"{num}. {text}")
        elif kind.startswith("li_"):
            lines.append(f"- {text}")
        elif kind == "blockquote":
            lines.extend([f"> {text}", ""])
        elif kind == "pre":
            lines.extend(["```", text, "```", ""])
        else:
            lines.extend([text, ""])

    if note.sources:
        lines.extend(["", "## Sources", ""])
        for src in note.sources:
            page_part = f" (Page {src.source_page_number})" if src.source_page_number else ""
            lines.append(f"- {src.source_type}: {src.source_reference or src.source_id or 'custom'}{page_part}")

    return "\n".join(lines).encode("utf-8")


def export_note_txt(note: Note) -> bytes:
    blocks = _parse_note_blocks(note)
    lines: list[str] = [note.title, "=" * min(len(note.title), 60), ""]
    if note.description:
        lines.extend([note.description, ""])

    for kind, text in blocks:
        if kind in {"h1", "h2", "h3", "h4"}:
            lines.extend(["", text.upper(), "-" * min(len(text), 40)])
        elif kind.startswith("li_ol_"):
            num = kind.split("_")[-1]
            lines.append(f"  {num}. {text}")
        elif kind.startswith("li_"):
            lines.append(f"  * {text}")
        elif kind == "blockquote":
            lines.append(f'  "{text}"')
        else:
            lines.extend([text, ""])

    return "\n".join(lines).encode("utf-8")


def export_note_docx(note: Note) -> bytes:
    blocks = _parse_note_blocks(note)
    document = docx.Document()
    document.add_heading(note.title, level=0)
    if note.description:
        document.add_paragraph(note.description)

    for kind, text in blocks:
        if kind == "h1":
            document.add_heading(text, level=1)
        elif kind == "h2":
            document.add_heading(text, level=2)
        elif kind in {"h3", "h4"}:
            document.add_heading(text, level=3)
        elif kind.startswith("li_ol_"):
            document.add_paragraph(text, style="List Number")
        elif kind.startswith("li_"):
            document.add_paragraph(text, style="List Bullet")
        elif kind == "blockquote":
            p = document.add_paragraph(text)
            p.italic = True
        else:
            document.add_paragraph(text)

    if note.sources:
        document.add_heading("Sources", level=2)
        for src in note.sources:
            page_part = f" (Page {src.source_page_number})" if src.source_page_number else ""
            document.add_paragraph(
                f"{src.source_type}: {src.source_reference or src.source_id or 'source'}{page_part}",
                style="List Bullet",
            )

    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()


def export_note_pdf(note: Note) -> bytes:
    blocks = _parse_note_blocks(note)
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    page_w, page_h = letter
    margin_x = 48.0
    cursor_y = page_h - 52.0

    def ensure_space(lines_needed: int = 1, step: float = 16.0) -> None:
        nonlocal cursor_y
        if cursor_y - lines_needed * step < 52.0:
            c.showPage()
            cursor_y = page_h - 52.0

    c.setFont("Helvetica-Bold", 16)
    for line in wrap(note.title, width=68) or [note.title]:
        ensure_space()
        c.drawString(margin_x, cursor_y, line)
        cursor_y -= 20.0
    cursor_y -= 6.0

    if note.description:
        c.setFont("Helvetica-Oblique", 10)
        for line in wrap(note.description, width=85):
            ensure_space()
            c.drawString(margin_x, cursor_y, line)
            cursor_y -= 14.0
        cursor_y -= 8.0

    for kind, text in blocks:
        if kind in {"h1", "h2", "h3", "h4"}:
            cursor_y -= 6.0
            c.setFont("Helvetica-Bold", 13 if kind in {"h1", "h2"} else 11)
            for line in wrap(text, width=74):
                ensure_space()
                c.drawString(margin_x, cursor_y, line)
                cursor_y -= 16.0
        elif kind.startswith("li_"):
            c.setFont("Helvetica", 10.5)
            prefix = f"{kind.split('_')[-1]}. " if kind.startswith("li_ol_") else "• "
            for idx, line in enumerate(wrap(text, width=82)):
                ensure_space()
                c.drawString(margin_x + 12.0, cursor_y, f"{prefix if idx == 0 else '  '}{line}")
                cursor_y -= 14.0
        else:
            c.setFont("Helvetica", 10.5)
            for line in wrap(text, width=88):
                ensure_space()
                c.drawString(margin_x, cursor_y, line)
                cursor_y -= 14.5
            cursor_y -= 4.0

    c.save()
    return buf.getvalue()


def render_note_export(
    note: Note, export_format: NoteExportFormat
) -> tuple[bytes, str, str]:
    if export_format == NoteExportFormat.PDF:
        return export_note_pdf(note), "application/pdf", "pdf"
    if export_format == NoteExportFormat.DOCX:
        return (
            export_note_docx(note),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "docx",
        )
    if export_format == NoteExportFormat.MARKDOWN:
        return export_note_markdown(note), "text/markdown; charset=utf-8", "md"
    if export_format == NoteExportFormat.TXT:
        return export_note_txt(note), "text/plain; charset=utf-8", "txt"
    raise ValueError(f"Unsupported note export format: {export_format}")


__all__ = [
    "export_note_docx",
    "export_note_markdown",
    "export_note_pdf",
    "export_note_txt",
    "render_note_export",
]

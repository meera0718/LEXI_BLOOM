"""Export service for assembled BLOOM_LENS learning transformation packages."""

import io
import json
from textwrap import wrap

import docx
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from BLOOM_LENS.backend.models import LensJob
from BLOOM_LENS.backend.types import LensExportFormat


def _build_sections(job: LensJob) -> list[dict[str, str]]:
    sections: list[dict[str, str]] = []
    for res in job.results:
        meta = res.result_metadata or {}
        prov = res.provenance_metadata or {}
        preview = str(meta.get("summary") or meta.get("title") or res.result_reference)
        sections.append(
            {
                "transformation": res.result_type,
                "feature": str(meta.get("feature") or res.result_type),
                "reference_id": res.result_reference,
                "summary": preview,
                "origin": str(prov.get("content_origin") or "ai_generated"),
            }
        )
    return sections


def export_lens_json(job: LensJob) -> bytes:
    payload = {
        "job_id": str(job.id),
        "source_title": job.source_title,
        "source_type": job.source_type,
        "source_metadata": job.source_metadata,
        "status": job.status,
        "preset": job.preset,
        "results": _build_sections(job),
    }
    return json.dumps(payload, indent=2).encode("utf-8")


def export_lens_markdown(job: LensJob) -> bytes:
    lines = [
        f"# BLOOM LENS Learning Pack: {job.source_title}",
        "",
        f"- **Source Type:** {job.source_type}",
        f"- **Job Status:** {job.status}",
        f"- **Preset:** {job.preset or 'custom'}",
        "",
        "## Generated Learning Outputs",
        "",
    ]
    for sec in _build_sections(job):
        lines.extend(
            [
                f"### {sec['transformation'].replace('_', ' ').title()}",
                f"- **Feature:** {sec['feature']}",
                f"- **Record ID:** `{sec['reference_id']}`",
                f"- **Provenance:** {sec['origin']}",
                "",
                sec["summary"],
                "",
            ]
        )
    return "\n".join(lines).encode("utf-8")


def export_lens_txt(job: LensJob) -> bytes:
    lines = [
        f"BLOOM LENS LEARNING PACK: {job.source_title}",
        "=" * 60,
        f"Source Type: {job.source_type} | Status: {job.status}",
        "",
    ]
    for sec in _build_sections(job):
        lines.extend(
            [
                f"* {sec['transformation'].upper()} ({sec['feature']}) [{sec['reference_id']}]",
                f"  {sec['summary']}",
                "",
            ]
        )
    return "\n".join(lines).encode("utf-8")


def export_lens_docx(job: LensJob) -> bytes:
    document = docx.Document()
    document.add_heading(f"BLOOM LENS: {job.source_title}", level=0)
    document.add_paragraph(
        f"Source Type: {job.source_type} | Preset: {job.preset or 'custom'} | Status: {job.status}"
    )
    for sec in _build_sections(job):
        document.add_heading(
            sec["transformation"].replace("_", " ").title(), level=2
        )
        document.add_paragraph(
            f"Target Feature: {sec['feature']} | Record ID: {sec['reference_id']} | Origin: {sec['origin']}"
        )
        document.add_paragraph(sec["summary"])

    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()


def export_lens_pdf(job: LensJob) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    _w, h = letter
    y = h - 52.0

    def check_page() -> None:
        nonlocal y
        if y < 56.0:
            c.showPage()
            y = h - 52.0

    c.setFont("Helvetica-Bold", 15)
    c.drawString(48.0, y, f"BLOOM LENS Learning Pack: {job.source_title[:55]}")
    y -= 22.0
    c.setFont("Helvetica", 10)
    c.drawString(
        48.0,
        y,
        f"Source: {job.source_type} | Status: {job.status} | Preset: {job.preset or 'custom'}",
    )
    y -= 24.0

    for sec in _build_sections(job):
        check_page()
        c.setFont("Helvetica-Bold", 12)
        c.drawString(48.0, y, sec["transformation"].replace("_", " ").title())
        y -= 16.0
        c.setFont("Helvetica", 9.5)
        c.drawString(
            48.0,
            y,
            f"Feature: {sec['feature']} | Ref: {sec['reference_id']} | Origin: {sec['origin']}",
        )
        y -= 14.0
        for line in wrap(sec["summary"], width=86):
            check_page()
            c.drawString(48.0, y, line)
            y -= 14.0
        y -= 8.0

    c.save()
    return buf.getvalue()


def render_lens_export(
    job: LensJob, export_format: LensExportFormat
) -> tuple[bytes, str, str]:
    if export_format == LensExportFormat.PDF:
        return export_lens_pdf(job), "application/pdf", "pdf"
    if export_format == LensExportFormat.DOCX:
        return (
            export_lens_docx(job),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "docx",
        )
    if export_format == LensExportFormat.MARKDOWN:
        return export_lens_markdown(job), "text/markdown; charset=utf-8", "md"
    if export_format == LensExportFormat.TXT:
        return export_lens_txt(job), "text/plain; charset=utf-8", "txt"
    if export_format == LensExportFormat.JSON:
        return export_lens_json(job), "application/json", "json"
    raise ValueError(f"Unsupported export format: {export_format}")


__all__ = ["render_lens_export"]

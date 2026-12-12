"""Server-side SVG, PNG, and PDF diagram exporters for BLOOM_VISUAL."""

from html import escape
import io
import math

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import landscape, letter
from reportlab.pdfgen import canvas

from BLOOM_VISUAL.backend.models import Visualization
from BLOOM_VISUAL.backend.types import DiagramExportFormat

_NODE_COLORS: dict[str, tuple[str, str]] = {
    "central": ("#1D6F6E", "#FFFFFF"),
    "main_topic": ("#E6F3F2", "#145352"),
    "sub_topic": ("#FDF8EE", "#1F2937"),
    "concept": ("#EFF6FF", "#1E3A8A"),
    "detail": ("#F9FAFB", "#374151"),
    "start": ("#ECFDF5", "#065F46"),
    "end": ("#FEF2F2", "#991B1B"),
    "process": ("#FFFBEB", "#92400E"),
    "decision": ("#F5F3FF", "#5B21B6"),
    "summary_group": ("#F3ECE0", "#1F2937"),
}


def _compute_bounds(viz: Visualization) -> tuple[float, float, float, float]:
    if not viz.nodes:
        return 0.0, 0.0, 800.0, 500.0
    xs = [n.position_x for n in viz.nodes]
    ys = [n.position_y for n in viz.nodes]
    min_x = min(xs) - 120.0
    min_y = min(ys) - 90.0
    max_x = max(xs) + 320.0
    max_y = max(ys) + 180.0
    return min_x, min_y, max(480.0, max_x - min_x), max(360.0, max_y - min_y)


def export_svg(viz: Visualization) -> bytes:
    min_x, min_y, width, height = _compute_bounds(viz)
    node_map = {n.node_identifier: n for n in viz.nodes}
    parts: list[str] = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{int(width)}" height="{int(height)}" viewBox="0 0 {int(width)} {int(height)}">',
        '<defs><marker id="arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#4B5563" /></marker></defs>',
        f'<rect width="100%" height="100%" fill="#FDF8EE" />',
        f'<text x="24" y="34" font-family="Verdana, Arial, sans-serif" font-size="18" font-weight="bold" fill="#1F2937">{escape(viz.title)} ({escape(viz.diagram_type)})</text>',
    ]

    for edge in viz.edges:
        src = node_map.get(edge.source_node_identifier)
        tgt = node_map.get(edge.target_node_identifier)
        if not src or not tgt:
            continue
        x1 = src.position_x - min_x + 90
        y1 = src.position_y - min_y + 65
        x2 = tgt.position_x - min_x + 90
        y2 = tgt.position_y - min_y + 65
        parts.append(
            f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#4B5563" stroke-width="2" marker-end="url(#arrow)" />'
        )
        if edge.relationship_label:
            mx = (x1 + x2) / 2
            my = (y1 + y2) / 2 - 6
            parts.append(
                f'<text x="{mx:.1f}" y="{my:.1f}" text-anchor="middle" font-family="Verdana, Arial, sans-serif" font-size="11" fill="#374151">{escape(edge.relationship_label[:40])}</text>'
            )

    for node in viz.nodes:
        x = node.position_x - min_x
        y = node.position_y - min_y + 30
        fill, fg = _NODE_COLORS.get(node.node_type, ("#FFFFFF", "#1F2937"))
        parts.append(
            f'<rect x="{x:.1f}" y="{y:.1f}" width="180" height="70" rx="12" fill="{fill}" stroke="#1D6F6E" stroke-width="2" />'
        )
        parts.append(
            f'<text x="{x + 90:.1f}" y="{y + 28:.1f}" text-anchor="middle" font-family="Verdana, Arial, sans-serif" font-size="12" font-weight="bold" fill="{fg}">{escape(node.label[:28])}</text>'
        )
        parts.append(
            f'<text x="{x + 90:.1f}" y="{y + 48:.1f}" text-anchor="middle" font-family="Verdana, Arial, sans-serif" font-size="10" fill="{fg}">[{escape(node.node_type)}]</text>'
        )

    parts.append("</svg>")
    return "\n".join(parts).encode("utf-8")


def export_png(viz: Visualization) -> bytes:
    min_x, min_y, width, height = _compute_bounds(viz)
    w = int(min(max(width, 600), 3000))
    h = int(min(max(height + 40, 420), 3000))
    img = Image.new("RGB", (w, h), color="#FDF8EE")
    draw = ImageDraw.Draw(img)
    font = ImageFont.load_default()

    draw.text((20, 16), f"{viz.title} [{viz.diagram_type}]", fill="#1F2937", font=font)
    node_map = {n.node_identifier: n for n in viz.nodes}

    for edge in viz.edges:
        src = node_map.get(edge.source_node_identifier)
        tgt = node_map.get(edge.target_node_identifier)
        if not src or not tgt:
            continue
        x1 = int(src.position_x - min_x + 90)
        y1 = int(src.position_y - min_y + 65)
        x2 = int(tgt.position_x - min_x + 90)
        y2 = int(tgt.position_y - min_y + 65)
        draw.line([(x1, y1), (x2, y2)], fill="#4B5563", width=2)
        if edge.relationship_label:
            draw.text(
                ((x1 + x2) // 2, (y1 + y2) // 2 - 10),
                edge.relationship_label[:30],
                fill="#374151",
                font=font,
            )

    for node in viz.nodes:
        x = int(node.position_x - min_x)
        y = int(node.position_y - min_y + 30)
        fill, fg = _NODE_COLORS.get(node.node_type, ("#FFFFFF", "#1F2937"))
        draw.rounded_rectangle(
            [x, y, x + 180, y + 70],
            radius=10,
            fill=fill,
            outline="#1D6F6E",
            width=2,
        )
        draw.text((x + 10, y + 18), node.label[:24], fill=fg, font=font)
        draw.text((x + 10, y + 40), f"[{node.node_type}]", fill=fg, font=font)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def export_pdf(viz: Visualization) -> bytes:
    buf = io.BytesIO()
    page_w, page_h = landscape(letter)
    c = canvas.Canvas(buf, pagesize=(page_w, page_h))

    c.setFillColorRGB(0.12, 0.16, 0.22)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(36, page_h - 40, f"{viz.title} ({viz.diagram_type})")

    min_x, min_y, raw_w, raw_h = _compute_bounds(viz)
    usable_w = page_w - 80
    usable_h = page_h - 140
    scale = min(usable_w / max(raw_w, 1.0), usable_h / max(raw_h, 1.0), 1.0)

    def to_pdf_xy(px: float, py: float) -> tuple[float, float]:
        sx = 40 + (px - min_x) * scale
        sy = page_h - 90 - (py - min_y) * scale
        return sx, sy

    node_map = {n.node_identifier: n for n in viz.nodes}
    c.setStrokeColorRGB(0.3, 0.35, 0.4)
    c.setLineWidth(1.2)
    for edge in viz.edges:
        src = node_map.get(edge.source_node_identifier)
        tgt = node_map.get(edge.target_node_identifier)
        if not src or not tgt:
            continue
        x1, y1 = to_pdf_xy(src.position_x + 80, src.position_y + 25)
        x2, y2 = to_pdf_xy(tgt.position_x + 80, tgt.position_y + 25)
        c.line(x1, y1, x2, y2)
        if edge.relationship_label:
            c.setFont("Helvetica", 8)
            c.drawCentredString((x1 + x2) / 2, (y1 + y2) / 2 + 4, edge.relationship_label[:35])

    box_w = max(90.0, 160.0 * scale)
    box_h = max(36.0, 56.0 * scale)
    for node in viz.nodes:
        x, y = to_pdf_xy(node.position_x, node.position_y)
        c.setFillColorRGB(0.95, 0.97, 0.96)
        c.setStrokeColorRGB(0.11, 0.44, 0.43)
        c.roundRect(x, y - box_h, box_w, box_h, 6, fill=1, stroke=1)
        c.setFillColorRGB(0.12, 0.16, 0.22)
        c.setFont("Helvetica-Bold", 9)
        c.drawString(x + 6, y - 16, node.label[:24])
        c.setFont("Helvetica", 7)
        c.drawString(x + 6, y - 28, f"[{node.node_type}]")

    # Page 2: Accessible textual outline of nodes and connections
    c.showPage()
    c.setFont("Helvetica-Bold", 13)
    c.drawString(40, page_h - 45, f"Accessible Text Outline: {viz.title}")
    cursor_y = page_h - 75
    c.setFont("Helvetica", 10)
    for node in viz.nodes:
        if cursor_y < 60:
            c.showPage()
            cursor_y = page_h - 50
            c.setFont("Helvetica", 10)
        line = f"- {node.label} ({node.node_type})"
        if node.description:
            line += f": {node.description[:90]}"
        c.drawString(40, cursor_y, line)
        cursor_y -= 16

    for edge in viz.edges:
        if cursor_y < 60:
            c.showPage()
            cursor_y = page_h - 50
            c.setFont("Helvetica", 10)
        label = edge.relationship_label or "connects to"
        c.drawString(
            40,
            cursor_y,
            f"  * {edge.source_node_identifier} --[{label}]--> {edge.target_node_identifier}",
        )
        cursor_y -= 15

    c.save()
    return buf.getvalue()


def render_diagram_export(
    viz: Visualization, export_format: DiagramExportFormat
) -> tuple[bytes, str]:
    if export_format == DiagramExportFormat.SVG:
        return export_svg(viz), "image/svg+xml"
    if export_format == DiagramExportFormat.PNG:
        return export_png(viz), "image/png"
    if export_format == DiagramExportFormat.PDF:
        return export_pdf(viz), "application/pdf"
    raise ValueError(f"Unsupported export format: {export_format}")


__all__ = ["export_pdf", "export_png", "export_svg", "render_diagram_export"]

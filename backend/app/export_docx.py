"""Word version of the measurement sheet (A4). The PDF and image versions are made in the browser."""

import base64
import binascii
import io
import re

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.image.exceptions import UnrecognizedImageError
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

ACCENT = RGBColor(0xA8, 0x52, 0x6C)
MUTED = RGBColor(0x6F, 0x64, 0x68)
UNIT_NAMES = {"in": "Inches", "cm": "Centimetres"}


def format_value(value):
    """14.50 -> "14.5", 14.00 -> "14", None -> a dash."""
    if value is None:
        return "—"
    return format(value.normalize(), "f")


def export_filename(record, customer):
    name = f"{customer.name} {record.garment_name} {record.measured_on.isoformat()}"
    name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "", name)
    return re.sub(r"\s+", "-", name.strip())


def _logo_stream(logo):
    match = re.fullmatch(r"data:image/(?:png|jpeg);base64,(.+)", logo or "", re.S)
    if not match:
        return None
    try:
        return io.BytesIO(base64.b64decode(match.group(1), validate=True))
    except (binascii.Error, ValueError):
        return None


def _line(doc, content, size=11, bold=False, color=None, align=None, space_after=2):
    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_after = Pt(space_after)
    if align is not None:
        paragraph.alignment = align
    run = paragraph.add_run(content)
    run.font.size = Pt(size)
    run.bold = bold
    if color is not None:
        run.font.color.rgb = color
    return paragraph


def _shade(cell, fill):
    shading = OxmlElement("w:shd")
    shading.set(qn("w:val"), "clear")
    shading.set(qn("w:color"), "auto")
    shading.set(qn("w:fill"), fill)
    cell._tc.get_or_add_tcPr().append(shading)


def _cell(cell, content, bold=False, color=None, align=None):
    paragraph = cell.paragraphs[0]
    if align is not None:
        paragraph.alignment = align
    run = paragraph.add_run(content)
    run.bold = bold
    if color is not None:
        run.font.color.rgb = color


def build_docx(record, customer, shop):
    doc = Document()
    doc.core_properties.title = f"Measurement sheet - {customer.name}"
    doc.core_properties.author = (shop.shop_name if shop else "") or "TailorMate"

    section = doc.sections[0]
    section.page_width, section.page_height = Mm(210), Mm(297)
    section.left_margin = section.right_margin = Mm(20)
    section.top_margin = section.bottom_margin = Mm(18)

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)

    center = WD_ALIGN_PARAGRAPH.CENTER
    logo = _logo_stream(shop.logo) if shop else None
    if logo:
        try:
            paragraph = doc.add_paragraph()
            paragraph.alignment = center
            paragraph.add_run().add_picture(logo, height=Mm(20))
        except UnrecognizedImageError:
            paragraph._p.getparent().remove(paragraph._p)
    if shop and shop.shop_name:
        _line(doc, shop.shop_name, size=22, bold=True, color=ACCENT, align=center)
    contact = " · ".join(part for part in ((shop.address, shop.phone) if shop else ()) if part)
    if contact:
        _line(doc, contact, size=9.5, color=MUTED, align=center)
    _line(doc, "MEASUREMENT SHEET", size=11, bold=True, color=MUTED, align=center, space_after=12)

    details = [
        ("Customer", customer.name),
        ("Mobile", customer.mobile),
        ("Address", customer.address),
        ("Date", record.measured_on.strftime("%d %b %Y")),
        ("Garment", record.garment_name),
        ("Unit", UNIT_NAMES[record.unit]),
    ]
    details = [(label, value) for label, value in details if value]
    table = doc.add_table(rows=len(details), cols=2)
    table.autofit = False  # fixed column widths, or Word shrinks the table to its text
    for row, (label, value) in zip(table.rows, details):
        row.cells[0].width, row.cells[1].width = Mm(35), Mm(135)
        _cell(row.cells[0], label, color=MUTED)
        _cell(row.cells[1], value, bold=label == "Customer")

    _line(doc, "", space_after=4)
    table = doc.add_table(rows=1, cols=2)
    table.style = "Table Grid"
    table.autofit = False
    right = WD_ALIGN_PARAGRAPH.RIGHT
    head = table.rows[0].cells
    _cell(head[0], "Measurement", bold=True)
    _cell(head[1], f"Value ({record.unit})", bold=True, align=right)
    for cell in head:
        _shade(cell, "F7ECEF")
    for item in record.values:
        cells = table.add_row().cells
        _cell(cells[0], item.label)
        _cell(cells[1], format_value(item.value), bold=True, align=right)
    for row in table.rows:
        row.cells[0].width, row.cells[1].width = Mm(120), Mm(50)

    if record.notes:
        _line(doc, "", space_after=4)
        _line(doc, "Special notes", bold=True, color=MUTED)
        _line(doc, record.notes)

    stream = io.BytesIO()
    doc.save(stream)
    stream.seek(0)
    return stream

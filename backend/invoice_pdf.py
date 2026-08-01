"""Simple invoice PDF generator using reportlab."""
from io import BytesIO
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.enums import TA_LEFT, TA_RIGHT


BRAND = colors.HexColor("#E11D48")
DARK = colors.HexColor("#0F0F14")
MUTED = colors.HexColor("#71717A")


def render_invoice(project: dict, payment: dict) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm)
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=26, textColor=DARK, spaceAfter=2)
    label = ParagraphStyle("label", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=8, textColor=MUTED, leading=10)
    val = ParagraphStyle("val", parent=styles["Normal"], fontName="Helvetica", fontSize=10, textColor=DARK, leading=13)
    small = ParagraphStyle("small", parent=styles["Normal"], fontName="Helvetica", fontSize=8, textColor=MUTED)

    story = []

    # Header
    header_tbl = Table(
        [[
            Paragraph("<b>VEDO <font color='#E11D48'>INDUSTRIES</font></b> <font size='7' color='#71717A'>PVT LTD</font>", ParagraphStyle("brand", fontSize=16, fontName="Helvetica-Bold", textColor=DARK)),
            Paragraph(f"<font color='#71717A' size='9'>Invoice</font><br/><font size='20'><b>#{payment['order_id'][-8:].upper()}</b></font>", ParagraphStyle("inv", alignment=TA_RIGHT)),
        ]],
        colWidths=[95 * mm, 75 * mm],
    )
    header_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story += [header_tbl, Spacer(1, 8 * mm)]

    # Bill to / details
    paid_at = payment.get("paid_at") or payment.get("created_at")
    date_str = datetime.fromisoformat(paid_at.replace("Z", "+00:00")).strftime("%d %b %Y") if paid_at else "-"
    phase = payment.get("phase", "-")
    info_tbl = Table(
        [[
            Paragraph("BILLED TO", label),
            Paragraph("PROJECT", label),
            Paragraph("DATE", label),
            Paragraph("PHASE", label),
        ], [
            Paragraph(f"<b>{project.get('artist_name','-')}</b><br/>{project.get('artist_email','-')}", val),
            Paragraph(f"<b>{project.get('title','-')}</b><br/>{project.get('service','-')}", val),
            Paragraph(date_str, val),
            Paragraph(phase.upper(), val),
        ]],
        colWidths=[45 * mm, 55 * mm, 35 * mm, 35 * mm],
    )
    info_tbl.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 4),
    ]))
    story += [info_tbl, Spacer(1, 10 * mm)]

    # Line item
    amount = (payment.get("amount_paise", 0) or 0) / 100
    line_tbl = Table(
        [
            ["Description", "Amount (INR)"],
            [f"{project.get('service','Service')} — {project.get('title','-')} ({phase.capitalize()} 50%)", f"Rs. {amount:,.2f}"],
        ],
        colWidths=[130 * mm, 40 * mm],
    )
    line_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BRAND),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("LINEBELOW", (0, 0), (-1, 0), 0.5, colors.white),
        ("BACKGROUND", (0, 1), (-1, 1), colors.HexColor("#FAFAFA")),
    ]))
    story += [line_tbl, Spacer(1, 4 * mm)]

    total_tbl = Table([["", "Total paid", f"Rs. {amount:,.2f}"]], colWidths=[85 * mm, 45 * mm, 40 * mm])
    total_tbl.setStyle(TableStyle([
        ("FONTNAME", (1, 0), (2, 0), "Helvetica-Bold"),
        ("ALIGN", (2, 0), (2, 0), "RIGHT"),
        ("TEXTCOLOR", (1, 0), (2, 0), BRAND),
        ("FONTSIZE", (1, 0), (2, 0), 14),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]))
    story += [total_tbl, Spacer(1, 20 * mm)]

    story += [
        Paragraph("Payment received via UPI. This receipt confirms your booking with Vedo Industries Pvt Ltd.", small),
        Spacer(1, 2 * mm),
        Paragraph(f"Order ID: <b>{payment.get('order_id','-')}</b>  ·  Payment ID: <b>{payment.get('payment_id','-')}</b>", small),
    ]

    doc.build(story)
    return buf.getvalue()

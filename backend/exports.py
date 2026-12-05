import io
import json
import os
import re
from pathlib import Path
from xml.sax.saxutils import escape

from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.platypus import HRFlowable
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate

from parsing import heading

TEMPLATES = {
    item['id']: item for item in json.loads(Path(__file__).with_name('template_catalog.json').read_text(encoding='utf-8'))
}
FONTS = {'serif': ('Times-Roman', 'Times New Roman'), 'sans': ('Helvetica', 'Arial'), 'mono': ('Courier', 'Courier New')}
BOLD_FONTS = {'Times-Roman': 'Times-Bold', 'Helvetica': 'Helvetica-Bold', 'Courier': 'Courier-Bold'}
CONTACT = re.compile(r'@|https?:|(?:\d[\s().-]*){7}', re.I)
BULLETS = ('• ', '- ', '* ')
FONT_PATH = next((p for p in (
    os.getenv('ATS_PDF_FONT'),
    str(Path(os.getenv('WINDIR', 'C:/Windows')) / 'Fonts' / 'arial.ttf'),
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
) if p and Path(p).is_file()), None)
if FONT_PATH:
    pdfmetrics.registerFont(TTFont('ResumeUnicode', FONT_PATH))


def pdf(lines, template='classic'):
    design = TEMPLATES[template]
    family, _ = FONTS[design['font']]
    accent = colors.HexColor(design['accent'])
    title = design['title']
    if FONT_PATH:
        try:
            ''.join(line for line, _ in lines).encode('cp1252')
        except UnicodeEncodeError:
            family = 'ResumeUnicode'
    output = io.BytesIO()
    margin = design['margin'] * 72
    doc = SimpleDocTemplate(output, title='TalentFreelancer ATS', leftMargin=margin, rightMargin=margin,
                            topMargin=46, bottomMargin=46)
    header, section = design['header'], design['section']
    pale = colors.linearlyInterpolatedColor(accent, colors.white, 0, 1, .90)
    body_family = 'Helvetica' if family == 'Times-Roman' else family
    strong = BOLD_FONTS.get(body_family, body_family)
    styles = {
        'title': ParagraphStyle('Title', fontName=BOLD_FONTS.get(family, family), fontSize=title, leading=title + 6,
                                alignment=TA_CENTER if design['center'] else TA_LEFT,
                                textColor=colors.white if header == 'band' else accent,
                                backColor=accent if header == 'band' else pale if header == 'tint' else None,
                                borderColor=accent if header == 'frame' else None,
                                borderWidth=1 if header == 'frame' else 0,
                                borderPadding=6 if header in ('band', 'frame', 'tint') else 0,
                                spaceBefore=5, spaceAfter=14, keepWithNext=True),
        'heading': ParagraphStyle('Heading', fontName=strong, fontSize=10.6, leading=14, textColor=accent,
                                  backColor=pale if section == 'shade' else None,
                                  borderPadding=2 if section == 'shade' else 0,
                                  spaceBefore=9, spaceAfter=4, keepWithNext=True),
        'contact': ParagraphStyle('Contact', fontName=family, fontSize=design['size'] - 1,
                                  alignment=TA_CENTER if design['center'] else TA_LEFT,
                                  textColor=colors.white if header == 'band' else colors.HexColor('#263244'),
                                  backColor=accent if header == 'band' else pale if header == 'tint' else None,
                                  borderPadding=3 if header == 'band' else 0,
                                  leading=design['size'] + 3, spaceAfter=4, keepWithNext=True),
        'entry': ParagraphStyle('Entry', fontName=strong, fontSize=design['size'] + .3,
                                leading=design['size'] + 4, textColor=colors.HexColor('#1c2631'), spaceBefore=4,
                                spaceAfter=2, keepWithNext=True),
        'text': ParagraphStyle('Body', fontName=body_family, fontSize=design['size'],
                               leading=design['size'] + 3.8, spaceAfter=design['space']),
        'bullet': ParagraphStyle('Bullet', fontName=body_family, fontSize=design['size'],
                                 leading=design['size'] + 3.6, leftIndent=12, bulletIndent=0, spaceAfter=3),
    }
    story = []
    index = 0
    while index < len(lines):
        line, kind = lines[index]
        index += 1
        if not line.strip():
            continue
        label = line.upper() if kind == 'heading' and heading(line) else line
        if kind == 'title' and header == 'stripe':
            stripe = HRFlowable(width='100%', color=accent, thickness=3, spaceAfter=5)
            stripe.keepWithNext = True
            story.append(stripe)
        if kind == 'title':
            details = []
            while index < len(lines) and lines[index][1] in ('role', 'contact'):
                detail, detail_kind = lines[index]
                face = strong if detail_kind == 'role' else body_family
                size = design['size'] + .5 if detail_kind == 'role' else design['size'] - .5
                details.append(f'<font name="{face}" size="{size}">{escape(detail)}</font>')
                index += 1
            title_style = styles['title']
            if details:
                title_style.autoLeading = 'min'
                label = escape(label) + '<br/>' + '<br/>'.join(details)
            else:
                label = escape(label)
            story.append(Paragraph(label, title_style))
        elif kind == 'bullet':
            story.append(Paragraph(escape(line[2:]), styles[kind], bulletText='•'))
        else:
            story.append(Paragraph(escape(label), styles[kind]))
        decoration = header if kind == 'title' else section if kind == 'heading' else None
        if decoration in ('line', 'rule', 'double'):
            for _ in range(2 if decoration == 'double' else 1):
                rule = HRFlowable(width='100%', color=accent, thickness=.55, spaceAfter=2)
                rule.keepWithNext = True
                story.append(rule)
    doc.build(story)
    return output.getvalue()


def resume_lines(text):
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    first_section = next((i for i, line in enumerate(lines) if heading(line)), None)
    if first_section is None:
        first_section = 1 + sum(bool(CONTACT.search(line)) for line in lines[1:3])
    kinds = []
    for index, line in enumerate(lines):
        if heading(line):
            kind = 'heading'
        elif index == 0:
            kind = 'title'
        elif index < first_section:
            kind = 'contact' if CONTACT.search(line) else 'role'
        elif line.startswith(BULLETS):
            kind = 'bullet'
        elif index + 1 < len(lines) and lines[index + 1].startswith(BULLETS):
            kind = 'entry'
        else:
            kind = 'text'
        kinds.append((line, kind))
    return kinds


def decorate(paragraph, treatment, accent):
    properties = paragraph._p.get_or_add_pPr()
    if treatment in ('band', 'shade', 'tint'):
        shading = OxmlElement('w:shd')
        fill = accent if treatment == 'band' else ''.join(
            f'{round(255 * .9 + int(accent[i:i + 2], 16) * .1):02X}' for i in (0, 2, 4))
        shading.set(qn('w:fill'), fill)
        properties.append(shading)
        if treatment == 'band':
            for run in paragraph.runs:
                run.font.color.rgb = RGBColor.from_string('FFFFFF')
    if treatment in ('frame', 'line', 'rule', 'double', 'stripe'):
        borders = OxmlElement('w:pBdr')
        sides = {'frame': ('top', 'left', 'bottom', 'right'), 'stripe': ('top',)}
        for side in sides.get(treatment, ('bottom',)):
            border = OxmlElement('w:' + side)
            for key, value in {'val': 'double' if treatment == 'double' else 'single',
                               'sz': '20' if treatment == 'stripe' else '5', 'space': '3', 'color': accent}.items():
                border.set(qn('w:' + key), value)
            borders.append(border)
        properties.append(borders)


def docx(text, template):
    design = TEMPLATES[template]
    _, font = FONTS[design['font']]
    accent = design['accent'][1:].upper()
    document = Document()
    for name in ('Normal', 'Heading 1', 'List Bullet'):
        document.styles[name].font.name = 'Arial' if font == 'Times New Roman' else font
    document.styles['Title'].font.name = font
    document.styles['Title'].font.bold = True
    document.styles['Heading 1'].font.bold = True
    document.styles['Heading 1'].font.size = Pt(10.6)
    document.styles['Heading 1'].paragraph_format.space_before = Pt(9)
    for name in ('Normal', 'List Bullet'):
        document.styles[name].font.size = Pt(design['size'])
        document.styles[name].paragraph_format.space_after = Pt(design['space'])
    document.styles['Title'].font.size = Pt(design['title'])
    for name in ('Title', 'Heading 1'):
        document.styles[name].font.color.rgb = RGBColor.from_string(accent)
    for section in document.sections:
        section.left_margin = section.right_margin = Inches(design['margin'])
        section.top_margin = section.bottom_margin = Inches(.7)
    for line, kind in resume_lines(text):
        if not line.strip():
            continue
        if kind in ('title', 'heading'):
            paragraph = document.add_paragraph(line, style='Title' if kind == 'title' else 'Heading 1')
            if kind == 'title' and design['center']:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            decorate(paragraph, design['header'] if kind == 'title' else design['section'], accent)
        elif kind in ('contact', 'role'):
            paragraph = document.add_paragraph()
            run = paragraph.add_run(line)
            run.font.size = Pt(design['size'] + .5 if kind == 'role' else design['size'] - .5)
            run.bold = kind == 'role'
            paragraph.paragraph_format.space_after = Pt(2)
            paragraph.paragraph_format.keep_with_next = True
            if design['center']:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            if design['header'] in ('band', 'tint'):
                decorate(paragraph, design['header'], accent)
        elif kind == 'entry':
            paragraph = document.add_paragraph()
            paragraph.add_run(line).bold = True
            paragraph.paragraph_format.keep_with_next = True
        elif kind == 'bullet':
            document.add_paragraph(line[2:], style='List Bullet')
        else:
            document.add_paragraph(line)
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


def report_pdf(report):
    lines = [('TalentFreelancer ATS report', 'title'),
             (f"{report['score']}/100 · {report['rating']}", 'heading'),
             (report['note'], 'text'),
             ('Scoring: pass = full credit, warning = half credit, fail = zero. Inapplicable checks are excluded.', 'text')]
    if report['match'] is not None:
        lines.append((f"Job description match: {report['match']}%", 'heading'))
        for label in ('matched', 'missing'):
            terms = ', '.join(item['term'] for item in report['keywords'][label])
            lines.append((f'{label.title()}: {terms or "None"}', 'text'))
    for group in report['groups']:
        lines.append((f"{group['name']} · {group['score'] if group['score'] is not None else 'N/A'}", 'heading'))
        for item in group['checks']:
            lines.append((f"{item['name']} — {item['status']}. {item['why']}", 'text'))
            if item['status'] in ('warning', 'fail'):
                lines.append((f"{item['priority']} priority. {item['fix']} {item['evidence']}", 'text'))
    return pdf(lines, 'modern')


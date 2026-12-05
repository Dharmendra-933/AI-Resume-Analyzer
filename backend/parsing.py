import io
import re
import zipfile
from pathlib import Path

from docx import Document
from pypdf import PdfReader

MAX_FILE = 5 * 1024 * 1024
MAX_TEXT = 60000
HEADINGS = {
    'Summary': 'summary|professional summary|profile|objective|career objective|about me',
    'Experience': 'experience|work experience|professional experience|employment|employment history|work history|internships',
    'Education': 'education|academic background|academic qualifications',
    'Skills': 'skills|technical skills|core competencies|areas of expertise|technologies',
    'Certifications': 'certifications|licenses|licenses and certifications',
    'Projects': 'projects|personal projects|selected projects|academic projects',
    'Achievements': 'achievements|awards|honors|honours|accomplishments',
    'Additional Information': 'additional information|languages|volunteering|publications|interests|references',
}


def heading(line):
    label = line.strip().rstrip(':').strip()
    return next((name for name, aliases in HEADINGS.items()
                 if re.fullmatch(aliases, label, re.I)), None)


def sections(text):
    result = {'Personal Information': ''}
    active = 'Personal Information'
    for line in text.splitlines():
        name = heading(line)
        if name:
            active = name
            result.setdefault(active, '')
        else:
            result[active] += line + '\n'
    return {name: body.strip() for name, body in result.items()}


def parse_upload(file):
    raw = file.read(MAX_FILE + 1)
    if len(raw) > MAX_FILE:
        raise ValueError('Maximum file size is 5 MB.')
    extension = Path(file.filename or '').suffix.casefold()
    layout = {}
    if extension == '.pdf' and raw.startswith(b'%PDF-'):
        pdf = PdfReader(io.BytesIO(raw))
        if pdf.is_encrypted:
            raise ValueError('Upload an unlocked PDF.')
        if len(pdf.pages) > 15:
            raise ValueError('PDF resumes can contain up to 15 pages.')
        pages = []
        images = 0
        for page in pdf.pages:
            content = page.get_contents()
            if content is not None and len(content.get_data()) > 4_000_000:
                raise ValueError('The PDF page content exceeds the processing limit.')
            pages.append(page.extract_text() or '')
            images += len(page.images.keys())
        layout = {'pages': len(pages), 'images': images, 'partial_text': any(not p.strip() for p in pages)}
        text = '\n'.join(pages)
        if not text.strip():
            raise ValueError('This PDF has no selectable text. Run OCR or upload a text-based PDF, DOCX or TXT.')
    elif extension == '.docx' and raw.startswith(b'PK\x03\x04'):
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            entries = archive.infolist()
            if len(entries) > 1000 or sum(x.file_size for x in entries) > 30_000_000:
                raise ValueError('The DOCX exceeds the expanded document limit.')
            if 'word/document.xml' not in archive.namelist():
                raise ValueError('This file is missing its DOCX document content.')
        document = Document(io.BytesIO(raw))
        tables = []
        lines = []
        for block in document.iter_inner_content():
            if hasattr(block, 'rows'):
                tables.append(block)
                lines.extend(cell.text for row in block.rows for cell in row.cells)
            else:
                prefix = '• ' if block.style.name.startswith('List Bullet') else ''
                lines.append(prefix + block.text)
        root = document.element
        layout = {
            'tables': len(tables),
            'images': len(root.xpath('.//w:drawing')),
            'columns': max([int(item.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}num', '1'))
                            for item in root.xpath('.//w:sectPr/w:cols')] or [1]),
            'header_footer': any('header' in rel.reltype or 'footer' in rel.reltype
                                 for rel in document.part.rels.values()),
            'textboxes': len(root.xpath('.//w:txbxContent')),
        }
        text = '\n'.join(lines)
    elif extension == '.txt':
        try:
            text = raw.decode('utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig')
        except UnicodeDecodeError as error:
            raise ValueError('Save the TXT file as UTF-8 or UTF-16 and try again.') from error
        if '\x00' in text:
            raise ValueError('Upload a plain text file.')
    else:
        raise ValueError('Upload a valid PDF, DOCX or TXT file.')
    return validate_text(text), layout


def validate_text(text):
    if not isinstance(text, str) or not re.search(r'\w', text):
        raise ValueError('Add a resume with readable text.')
    if len(text) > MAX_TEXT:
        raise ValueError('Resume text can contain up to 60,000 characters.')
    return text.replace('\r\n', '\n').replace('\r', '\n').strip()


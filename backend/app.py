import io
import os
import threading
import time
from pathlib import Path

from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
from docx.opc.exceptions import PackageNotFoundError
from lxml.etree import XMLSyntaxError
from pypdf.errors import PyPdfError
from zipfile import BadZipFile

from accounts import current_account, initialize, record_download
from analysis_engine import analyze
from exports import TEMPLATES, docx, pdf, report_pdf, resume_lines
from improvement import RuleBasedProvider
from parsing import MAX_FILE, parse_upload, sections, validate_text

app = Flask(__name__)
app.config.update(
    MAX_CONTENT_LENGTH=MAX_FILE + 1024 * 1024,
    MAX_FORM_MEMORY_SIZE=512 * 1024,
    MAX_FORM_PARTS=8,
    FRONTEND_ORIGINS=[origin.strip() for origin in os.getenv(
        'FRONTEND_ORIGIN', 'http://localhost:3000,http://127.0.0.1:3000').split(',') if origin.strip()],
)
CORS(app, origins=app.config['FRONTEND_ORIGINS'], supports_credentials=True)
initialize(app)
provider = RuleBasedProvider()
rate_lock = threading.Lock()
rate = {}
active = threading.BoundedSemaphore(2)


@app.before_request
def limit_requests():
    if request.method != 'POST':
        return None
    origin = request.headers.get('Origin')
    if origin and origin not in app.config['FRONTEND_ORIGINS']:
        return jsonify(error='This request origin is not allowed.'), 403
    if app.testing:
        return None
    now = time.monotonic()
    is_auth = request.path.startswith('/api/auth/')
    address = (request.remote_addr, is_auth)
    with rate_lock:
        if len(rate) >= 4096:
            for key in list(rate):
                if now - rate[key][0] >= 60:
                    del rate[key]
            if len(rate) >= 4096 and address not in rate:
                return jsonify(error='Service is busy. Try again shortly.'), 429
        started, count = rate.get(address, (now, 0))
        if now - started >= 60:
            started, count = now, 0
        if count >= (10 if is_auth else 40):
            return jsonify(error='Too many requests. Try again in a minute.'), 429
        rate[address] = (started, count + 1)
    if not active.acquire(blocking=False):
        return jsonify(error='Service is busy. Try again shortly.'), 503
    request.environ['ats.analysis_slot'] = True
    return None


@app.teardown_request
def release_slot(error):
    if request.environ.pop('ats.analysis_slot', False):
        active.release()


@app.after_request
def private_response(response):
    response.headers['Cache-Control'] = 'no-store'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    return response


@app.errorhandler(413)
def large_request(error):
    return jsonify(error='The request exceeds the upload limit.'), 413


@app.errorhandler(500)
def internal_error(error):
    return jsonify(error='The request could not be processed.'), 500


@app.get('/health')
@app.get('/api/health')
def health():
    return jsonify(status='ok', product='TalentFreelancer ATS')


def inputs():
    source = request.form if request.mimetype == 'multipart/form-data' else request.get_json(silent=True)
    if not isinstance(source, dict) and source is not request.form:
        raise ValueError('Send JSON or multipart form data.')
    file = request.files.get('resume')
    text, layout = parse_upload(file) if file else (validate_text(source.get('text')), {})
    job = source.get('job', source.get('jd', ''))
    target = source.get('target', '')
    if not isinstance(job, str) or len(job) > 20000:
        raise ValueError('Job description can contain up to 20,000 characters.')
    if not isinstance(target, str) or len(target) > 150:
        raise ValueError('Target title can contain up to 150 characters.')
    return text, layout, job, target


@app.post('/analyze')
@app.post('/api/analyze')
@app.post('/api/recheck')
@app.post('/api/match')
@app.post('/api/parse')
@app.post('/api/improve')
def process():
    if request.path in ('/api/improve', '/api/recheck') and not current_account():
        return jsonify(error='Sign in to edit or recheck your resume.'), 401
    try:
        text, layout, job, target = inputs()
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except (PyPdfError, BadZipFile, PackageNotFoundError, XMLSyntaxError, OSError, KeyError, TypeError, IndexError, NotImplementedError, RecursionError):
        return jsonify(error='Unable to read this document. Try a fresh PDF, DOCX or TXT copy.'), 400
    if request.path.endswith('/parse'):
        return jsonify(text=text, layout=layout, sections=sections(text))
    if request.path.endswith('/improve'):
        return jsonify(provider=provider.name, suggestions=provider.suggest(text))
    report = analyze(text, layout, job, target)
    if request.path.endswith('/match'):
        return jsonify(report['keywords'])
    return jsonify(report)


@app.post('/api/export/<kind>')
def export(kind):
    account = current_account() if kind != 'report' else None
    if kind in ('pdf', 'docx', 'txt', 'preview-pdf') and not account:
        return jsonify(error='Sign in to download your resume.'), 401
    try:
        text, layout, job, target = inputs()
        source = request.get_json(silent=True) or {}
        template = source.get('template', 'classic')
        if not isinstance(template, str) or template not in TEMPLATES:
            raise ValueError('Select a supported template.')
        if kind == 'report':
            data, mime, name = report_pdf(analyze(text, layout, job, target)), 'application/pdf', 'talentfreelancer-ats-report.pdf'
        elif kind in ('pdf', 'preview-pdf'):
            data, mime, name = pdf(resume_lines(text), template), 'application/pdf', 'resume.pdf'
        elif kind == 'docx':
            data, mime, name = docx(text, template), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'resume.docx'
        elif kind == 'txt':
            data, mime, name = text.encode('utf-8'), 'text/plain', 'resume.txt'
        else:
            return jsonify(error='Unsupported export format.'), 404
    except ValueError as error:
        return jsonify(error=str(error)), 400
    except (PyPdfError, BadZipFile, PackageNotFoundError, XMLSyntaxError, OSError, KeyError, TypeError, IndexError, NotImplementedError, RecursionError):
        return jsonify(error='Unable to process this document.'), 400
    if kind in ('pdf', 'docx', 'txt'):
        record_download(account['id'], template, kind)
    return send_file(io.BytesIO(data), mimetype=mime, as_attachment=kind != 'preview-pdf', download_name=name)


if __name__ == '__main__':
    app.run(port=5000)


import io
import sqlite3
import time
import unittest
from pathlib import Path
from uuid import uuid4
from contextlib import closing

from docx import Document
from pypdf import PdfReader, PdfWriter
from werkzeug.security import generate_password_hash
from werkzeug.test import EnvironBuilder

from accounts import COOKIE, db, token_hash
from app import app

RESUME = """Taylor Example
taylor@example.test | (202) 555-0102

Summary
Analyst who improves reporting processes and communicates trends to operations teams.

Experience
Operations Analyst | Example Studio | 2022–2025
- Built reports for 8 teams in order to track support metrics.
• Reduced ticket volume by 23%.
- Helped with onboarding customer teams.

Education
Bachelor of Arts

Skills
SQL, Excel, data analysis
"""
JOB = 'SQL, Excel, Tableau, data analysis and communication are required.'


class ProductTests(unittest.TestCase):
    def setUp(self):
        app.testing = True
        self.client = app.test_client()
        database = Path(app.instance_path) / f'unit-test-{uuid4().hex}.sqlite3'
        self.addCleanup(database.unlink, missing_ok=True)
        previous = app.config['ACCOUNT_DB']
        self.addCleanup(app.config.__setitem__, 'ACCOUNT_DB', previous)
        app.config['ACCOUNT_DB'] = str(database)
        self.assertEqual(self.post('auth/signup', name='Taylor Example', email='member@example.test',
                                   password='test-only-password').status_code, 200)

    def post(self, route, **payload):
        return self.client.post('/api/' + route, json=payload)

    def upload(self, content, filename, route='analyze'):
        with closing(EnvironBuilder(path='/api/' + route, method='POST', data={
            'resume': (io.BytesIO(content), filename), 'jd': JOB,
        })) as builder:
            environ = builder.get_environ()
            with environ['wsgi.input']:
                return self.client.open(environ, buffered=True)

    def test_permissions_and_dashboard_events(self):
        guest = app.test_client()
        self.assertEqual(guest.post('/api/export/pdf', json={'text': RESUME}).status_code, 401)
        self.assertEqual(guest.post('/api/improve', json={'text': RESUME}).status_code, 401)
        self.assertEqual(guest.get('/api/admin/overview').status_code, 401)
        self.assertEqual(self.client.get('/api/admin/overview').status_code, 403)
        self.assertEqual(self.post('export/preview-pdf', text=RESUME).status_code, 200)
        self.assertEqual(self.post('export/pdf', text=RESUME).status_code, 200)
        self.assertEqual(self.post('export/docx', text=RESUME, template='modern').status_code, 200)
        self.assertEqual(self.post('export/txt', text='').status_code, 400)
        setup = app.test_cli_runner().invoke(args=['create-admin', '--email', 'owner@example.test',
                                                   '--password', 'test-owner-password'])
        self.assertEqual(setup.exit_code, 0, setup.output)
        self.assertEqual(guest.post('/api/auth/login', json={'email': 'owner@example.test',
                                                            'password': 'test-owner-password'}).status_code, 200)
        overview = guest.get('/api/admin/overview').json
        self.assertEqual(overview['signups'], 1)
        self.assertEqual(overview['downloads'], 2)
        self.assertEqual({item['format'] for item in overview['by_format']}, {'pdf', 'docx'})
        self.assertEqual(guest.post('/api/auth/logout', json={}).status_code, 200)
        self.assertEqual(guest.get('/api/admin/overview').status_code, 401)

    def test_email_auth_validation(self):
        self.assertEqual(self.post('auth/signup', name='Another Member', email='member@example.test',
                                   password='another-test-password').status_code, 409)
        self.assertEqual(self.post('auth/login', email='member@example.test', password='wrong-test-password').status_code, 401)
        self.assertEqual(self.client.post('/api/auth/logout', json={}, headers={'Origin': 'https://other.example'}).status_code, 403)
        self.assertTrue(self.client.get('/api/auth/session').json['account'])
        self.assertEqual(self.client.get('/api/auth/google').status_code, 404)
        self.assertEqual(self.client.get('/api/auth/google/callback').status_code, 404)

    def test_signup_requires_name_and_returns_the_trimmed_value(self):
        credentials = dict(email='other@example.test', password='another-test-password')
        for invalid in (None, '', '   ', 42, 'a' * 121):
            with self.subTest(name=invalid):
                self.assertEqual(self.post('auth/signup', name=invalid, **credentials).status_code, 400)
        self.assertEqual(self.post('auth/signup', **credentials).status_code, 400)
        response = self.post('auth/signup', name='  Casey Example  ', **credentials)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json['account']['name'], 'Casey Example')
        self.assertEqual(self.client.get('/api/auth/session').json['account']['name'], 'Casey Example')

    def test_existing_accounts_gain_nullable_name_without_losing_login(self):
        database = Path(app.instance_path) / f'unit-test-legacy-{uuid4().hex}.sqlite3'
        self.addCleanup(database.unlink, missing_ok=True)
        app.config['ACCOUNT_DB'] = str(database)
        with closing(sqlite3.connect(database)) as connection, connection:
            connection.execute('''CREATE TABLE accounts (
                id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT,
                admin INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, provider TEXT NOT NULL
            )''')
            connection.execute('''INSERT INTO accounts (email, password_hash, created_at, provider)
                                  VALUES (?, ?, ?, ?)''',
                               ('existing@example.test', generate_password_hash('legacy-password'), 123, 'email'))
        existing = self.post('auth/login', email='existing@example.test', password='legacy-password')
        self.assertEqual(existing.status_code, 200)
        self.assertIsNone(existing.json['account']['name'])
        self.assertEqual(self.client.get('/api/auth/session').json['account']['email'], 'existing@example.test')
        new_member = self.post('auth/signup', name='New Member', email='new@example.test', password='another-test-password')
        self.assertEqual(new_member.json['account']['name'], 'New Member')
        with closing(sqlite3.connect(database)) as connection:
            existing_row = connection.execute('SELECT name, created_at FROM accounts WHERE id = 1').fetchone()
            self.assertEqual(existing_row, (None, 123))

    def test_members_directory_auth_pagination_and_search(self):
        guest = app.test_client()
        self.assertEqual(guest.get('/api/admin/members').status_code, 401)
        self.assertEqual(self.client.get('/api/admin/members').status_code, 403)
        setup = app.test_cli_runner().invoke(args=['create-admin', '--email', 'owner@example.test',
                                                   '--password', 'test-owner-password'])
        self.assertEqual(setup.exit_code, 0, setup.output)
        self.assertEqual(guest.post('/api/auth/login', json={'email': 'owner@example.test',
                                                            'password': 'test-owner-password'}).status_code, 200)
        now = int(time.time()) + 10
        with app.app_context():
            connection = db()
            with connection:
                connection.executemany('INSERT INTO accounts (name, email, created_at, provider) VALUES (?, ?, ?, ?)',
                                       [(f'Search Member {index}', f'example{index}@example.test', now, 'email')
                                        for index in range(21)])
        directory = guest.get('/api/admin/members').json
        self.assertEqual((directory['total'], directory['page'], directory['page_size']), (22, 1, 20))
        self.assertEqual(len(directory['members']), 20)
        self.assertEqual(directory['members'][0]['name'], 'Search Member 20')
        self.assertEqual(set(directory['members'][0]), {'id', 'name', 'email', 'created_at'})
        self.assertEqual(len(guest.get('/api/admin/members?page=2').json['members']), 2)
        self.assertEqual(guest.get('/api/admin/members?q=TAYLOR').json['total'], 1)
        self.assertEqual(guest.get('/api/admin/members?q=example20%40example.test').json['total'], 1)
        self.assertEqual(guest.get('/api/admin/members?q=owner').json['total'], 0)
        self.assertEqual(guest.get('/api/admin/members?page=0').status_code, 400)
        self.assertEqual(guest.get('/api/admin/members?q=' + 'a' * 255).status_code, 400)

    def test_old_provider_session_cannot_access_member_routes(self):
        guest = app.test_client()
        token = uuid4().hex
        now = int(time.time())
        with app.app_context():
            connection = db()
            with connection:
                result = connection.execute(
                    'INSERT INTO accounts (email, created_at, provider) VALUES (?, ?, ?)',
                    ('legacy@example.test', now, 'google'),
                )
                connection.execute('INSERT INTO sessions VALUES (?, ?, ?)',
                                   (token_hash(token), result.lastrowid, now + 600))
        guest.set_cookie(COOKIE, token, path='/api')
        self.assertIsNone(guest.get('/api/auth/session').json['account'])
        self.assertEqual(guest.post('/api/export/pdf', json={'text': RESUME}).status_code, 401)

    def test_health_and_determinism(self):
        self.assertEqual(self.client.get('/api/health').json['status'], 'ok')
        first = self.post('analyze', text=RESUME, job=JOB).json
        self.assertEqual(first, self.post('analyze', text=RESUME, job=JOB).json)
        self.assertGreaterEqual(len(first['checks']), 40)
        self.assertTrue(0 <= first['score'] <= 100)
        self.assertEqual(first['checks'][0]['status'], 'pass')
        self.assertEqual(first['layout'], {})
        self.assertIn('tableau', first['missing'])
        self.assertIn('sql', [item['term'] for item in first['keywords']['matched']])
        self.assertEqual(self.post('analyze', text=RESUME).json['match'], None)

    def test_text_formats_and_missing_sections(self):
        for encoding in ['utf-8', 'utf-16']:
            response = self.upload(RESUME.encode(encoding), 'example.txt')
            self.assertEqual(response.status_code, 200)
            self.assertIn('2022–2025', response.json['text'])
        report = self.post('analyze', text='Taylor Example').json
        self.assertEqual(report['counts']['fail'], 2)

    def test_document_errors(self):
        self.assertEqual(self.upload(b'invalid', 'fake.pdf').status_code, 400)
        self.assertEqual(self.upload(b'PK\x03\x04broken', 'fake.docx').status_code, 400)
        self.assertEqual(self.upload(b'\x00\x00', 'binary.txt').status_code, 400)
        self.assertEqual(self.upload(b'', 'empty.txt').status_code, 400)
        self.assertEqual(self.upload(b'a' * (5 * 1024 * 1024 + 1), 'large.txt').status_code, 400)
        self.assertEqual(self.upload(b'a' * (7 * 1024 * 1024), 'large.txt').status_code, 413)
        self.assertEqual(self.post('analyze', text='').status_code, 400)
        self.assertEqual(self.post('analyze', text=RESUME, job=['invalid']).status_code, 400)
        self.assertEqual(self.post('export/pdf', text=RESUME, template=[]).status_code, 400)

    def test_image_only_and_multipage_pdfs(self):
        writer = PdfWriter()
        writer.add_blank_page(width=600, height=800)
        output = io.BytesIO()
        writer.write(output)
        response = self.upload(output.getvalue(), 'scan.pdf')
        self.assertEqual(response.status_code, 400)
        self.assertIn('OCR', response.json['error'])
        response = self.post('export/pdf', text=('Taylor Example\nExperience\n' + RESUME * 12), template='executive')
        self.assertEqual(response.status_code, 200)
        parsed = self.upload(response.data, 'multipage.pdf')
        self.assertEqual(parsed.status_code, 200)
        self.assertGreater(parsed.json['stats']['pages'], 1)

    def test_layout_findings_and_docx(self):
        document = Document()
        document.add_paragraph('Taylor Example')
        document.add_paragraph('taylor@example.test')
        document.add_heading('Experience', level=1)
        document.add_paragraph('Built reports for 8 teams.', style='List Bullet')
        document.add_table(rows=1, cols=1).cell(0, 0).text = 'Skills summary'
        output = io.BytesIO()
        document.save(output)
        response = self.upload(output.getvalue(), 'tables.docx')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json['layout']['tables'], 1)
        self.assertIn('• Built reports', response.json['text'])
        result = self.post('analyze', text=RESUME).json
        self.assertEqual(next(item['status'] for item in result['checks'] if item['id'] == 'table-layout'), 'not-applicable')

    def test_improve_and_recheck(self):
        suggestions = self.post('improve', text=RESUME).json['suggestions']
        safe = next(item for item in suggestions if 'in order to' in item['before'])
        self.assertTrue(safe['safe'])
        self.assertIn('8 teams', safe['after'])
        self.assertTrue(any(not item['safe'] for item in suggestions))
        before = self.post('analyze', text=RESUME, job=JOB).json
        after = self.post('recheck', text=RESUME.replace('in order to', 'to').replace('- ', '• '), job=JOB).json
        self.assertGreater(after['score'], before['score'])
        self.assertEqual(after['match'], before['match'])

    def test_exports(self):
        for template in ('classic', 'modern', 'executive'):
            pdf = self.post('export/pdf', text=RESUME, template=template)
            self.assertEqual(pdf.status_code, 200)
            pages = PdfReader(io.BytesIO(pdf.data)).pages
            self.assertIn('Taylor Example', pages[0].extract_text())
            parsed = self.upload(pdf.data, 'resume.pdf', route='parse')
            self.assertEqual(parsed.status_code, 200)
            word = self.post('export/docx', text=RESUME, template=template)
            self.assertEqual(word.status_code, 200)
            document = Document(io.BytesIO(word.data))
            self.assertTrue(any(p.style.name == 'Heading 1' for p in document.paragraphs))
            self.assertEqual(self.upload(word.data, 'resume.docx').status_code, 200)
        report = self.upload(RESUME.encode(), 'resume.txt', route='export/report')
        self.assertEqual(report.status_code, 200)
        reader = PdfReader(io.BytesIO(report.data))
        self.assertIn('TalentFreelancer ATS report', reader.pages[0].extract_text())
        self.assertEqual(self.post('export/txt', text=RESUME).data, RESUME.strip().encode())


if __name__ == '__main__':
    unittest.main()


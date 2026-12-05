import hashlib
import os
import re
import secrets
import sqlite3
import time
from pathlib import Path
from urllib.parse import urlsplit

import click
from flask import Blueprint, current_app, g, jsonify, request
from flask.cli import with_appcontext
from werkzeug.security import check_password_hash, generate_password_hash

accounts = Blueprint('accounts', __name__, url_prefix='/api')
COOKIE = 'ats_account'
SESSION_AGE = 14 * 86400
MEMBER_PAGE_SIZE = 20
EMAIL = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
DUMMY_HASH = generate_password_hash(secrets.token_urlsafe(24))
SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE NOT NULL, password_hash TEXT,
    admin INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL, provider TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiration ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS downloads (
    id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    template TEXT NOT NULL, format TEXT NOT NULL, downloaded_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS download_date ON downloads(downloaded_at);
"""


def initialize(app):
    private_path = Path(app.instance_path)
    private_path.mkdir(parents=True, exist_ok=True)
    frontend = os.getenv('ACCOUNT_FRONTEND_URL', app.config['FRONTEND_ORIGINS'][0]).rstrip('/')
    app.config.update(
        ACCOUNT_COOKIE_SECURE=urlsplit(frontend).scheme == 'https',
        ACCOUNT_DB=os.getenv('ACCOUNT_DB', str(private_path / 'accounts.sqlite3')),
        LOCAL_ADMIN_SETUP=not os.getenv('ACCOUNT_DB') and urlsplit(frontend).hostname in ('localhost', '127.0.0.1')
                          and urlsplit(frontend).scheme == 'http',
    )
    if app.config['LOCAL_ADMIN_SETUP']:
        setup_path = private_path / 'local-admin-setup'
        try:
            with setup_path.open('x', encoding='ascii') as stream:
                stream.write(secrets.token_urlsafe(32))
        except FileExistsError:
            pass
        app.config['LOCAL_ADMIN_TOKEN_PATH'] = setup_path
    app.register_blueprint(accounts)
    app.teardown_appcontext(close_db)
    app.cli.add_command(create_admin)


def db():
    if 'account_db' not in g:
        connection = sqlite3.connect(current_app.config['ACCOUNT_DB'], timeout=5)
        connection.row_factory = sqlite3.Row
        g.account_db = connection
        connection.execute('PRAGMA foreign_keys = ON')
        connection.executescript(SCHEMA)
        if not has_name_column(connection):
            with connection:
                connection.execute('BEGIN IMMEDIATE')
                if not has_name_column(connection):
                    connection.execute('ALTER TABLE accounts ADD COLUMN name TEXT')
    return g.account_db


def has_name_column(connection):
    return any(column['name'] == 'name' for column in connection.execute('PRAGMA table_info(accounts)'))


def close_db(_error):
    connection = g.pop('account_db', None)
    if connection:
        connection.close()


def clean_email(value):
    if not isinstance(value, str):
        return None
    email = value.strip().casefold()
    return email if len(email) <= 254 and EMAIL.fullmatch(email) else None


def valid_password(password):
    return isinstance(password, str) and 10 <= len(password) <= 128


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current_account():
    token = request.cookies.get(COOKIE, '')
    if 'account' not in g:
        g.account = None
        if 32 <= len(token) <= 128:
            g.account = db().execute(
                'SELECT accounts.* FROM accounts JOIN sessions ON sessions.account_id = accounts.id '
                'WHERE token_hash = ? AND expires_at > ? AND accounts.password_hash IS NOT NULL',
                (token_hash(token), int(time.time())),
            ).fetchone()
    return g.account


def public_account(account):
    return dict(name=account['name'], email=account['email'], admin=bool(account['admin'])) if account else None


def start_session(account, response):
    token = secrets.token_urlsafe(32)
    old = request.cookies.get(COOKIE)
    now = int(time.time())
    connection = db()
    with connection:
        connection.execute('DELETE FROM sessions WHERE expires_at <= ?', (now,))
        if old:
            connection.execute('DELETE FROM sessions WHERE token_hash = ?', (token_hash(old),))
        connection.execute('INSERT INTO sessions VALUES (?, ?, ?)', (token_hash(token), account['id'], now + SESSION_AGE))
    response.set_cookie(COOKIE, token, max_age=SESSION_AGE, httponly=True,
                        secure=current_app.config['ACCOUNT_COOKIE_SECURE'], samesite='Lax', path='/api')
    return response


def local_setup_available():
    return (
        current_app.config['LOCAL_ADMIN_SETUP'] and not current_app.testing
        and request.remote_addr in ('127.0.0.1', '::1')
        and urlsplit(request.host_url).hostname in ('localhost', '127.0.0.1', '::1')
        and not db().execute('SELECT 1 FROM accounts WHERE admin = 1 LIMIT 1').fetchone()
    )


@accounts.get('/auth/session')
def auth_session():
    return jsonify(account=public_account(current_account()), local_setup=local_setup_available())


@accounts.post('/auth/setup-admin')
def setup_admin():
    if not local_setup_available():
        return jsonify(error='Local administrator setup is unavailable.'), 404
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error='Enter the setup code, email, and password.'), 400
    token = data.get('code')
    expected = current_app.config['LOCAL_ADMIN_TOKEN_PATH'].read_text(encoding='ascii').strip()
    if not isinstance(token, str) or len(token) > 100 or not secrets.compare_digest(
        token.strip().encode('utf-8'), expected.encode('ascii')
    ):
        return jsonify(error='The local setup code is incorrect.'), 403
    email, password = clean_email(data.get('email')), data.get('password')
    if not email or not valid_password(password):
        return jsonify(error='Enter a valid email and a password of 10–128 characters.'), 400
    connection = db()
    try:
        with connection:
            connection.execute('BEGIN IMMEDIATE')
            if connection.execute('SELECT 1 FROM accounts WHERE admin = 1 LIMIT 1').fetchone():
                return jsonify(error='An administrator already exists.'), 409
            result = connection.execute(
                'INSERT INTO accounts (email, password_hash, admin, created_at, provider) VALUES (?, ?, 1, ?, ?)',
                (email, generate_password_hash(password), int(time.time()), 'email'),
            )
    except sqlite3.IntegrityError:
        return jsonify(error='Use an email that is not registered already.'), 409
    account = connection.execute('SELECT * FROM accounts WHERE id = ?', (result.lastrowid,)).fetchone()
    return start_session(account, jsonify(account=public_account(account)))


@accounts.post('/auth/signup')
def signup():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error='Enter your full name, email address, and password.'), 400
    name = data.get('name')
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 120:
        return jsonify(error='Enter a full name of 1–120 characters.'), 400
    email, password = clean_email(data.get('email')), data.get('password')
    if not email or not valid_password(password):
        return jsonify(error='Enter a valid email and a password of 10–128 characters.'), 400
    connection = db()
    try:
        with connection:
            result = connection.execute(
                'INSERT INTO accounts (name, email, password_hash, created_at, provider) VALUES (?, ?, ?, ?, ?)',
                (name.strip(), email, generate_password_hash(password), int(time.time()), 'email'),
            )
    except sqlite3.IntegrityError:
        return jsonify(error='An account already exists for this email. Sign in to continue.'), 409
    account = connection.execute('SELECT * FROM accounts WHERE id = ?', (result.lastrowid,)).fetchone()
    return start_session(account, jsonify(account=public_account(account)))


@accounts.post('/auth/login')
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not valid_password(data.get('password')):
        return jsonify(error='Email or password is incorrect.'), 401
    account = db().execute('SELECT * FROM accounts WHERE email = ?', (clean_email(data.get('email')),)).fetchone()
    stored = account['password_hash'] if account else None
    verified = check_password_hash(stored or DUMMY_HASH, data['password'])
    if not stored or not verified:
        return jsonify(error='Email or password is incorrect.'), 401
    return start_session(account, jsonify(account=public_account(account)))


@accounts.post('/auth/logout')
def logout():
    token = request.cookies.get(COOKIE)
    if token:
        connection = db()
        with connection:
            connection.execute('DELETE FROM sessions WHERE token_hash = ?', (token_hash(token),))
    response = jsonify(account=None)
    response.delete_cookie(COOKIE, path='/api', httponly=True,
                           secure=current_app.config['ACCOUNT_COOKIE_SECURE'], samesite='Lax')
    return response


def record_download(account_id, template, kind):
    connection = db()
    with connection:
        connection.execute('INSERT INTO downloads (account_id, template, format, downloaded_at) VALUES (?, ?, ?, ?)',
                           (account_id, template, kind, int(time.time())))


@accounts.get('/admin/overview')
def overview():
    account = current_account()
    if not account:
        return jsonify(error='Sign in to view the dashboard.'), 401
    if not account['admin']:
        return jsonify(error='Administrator access is required.'), 403
    connection = db()
    cutoff = int(time.time()) - 7 * 86400
    return jsonify(
        signups=connection.execute('SELECT COUNT(*) FROM accounts WHERE admin = 0').fetchone()[0],
        downloads=connection.execute('SELECT COUNT(*) FROM downloads').fetchone()[0],
        recent_signups=connection.execute('SELECT COUNT(*) FROM accounts WHERE admin = 0 AND created_at >= ?', (cutoff,)).fetchone()[0],
        recent_downloads=connection.execute('SELECT COUNT(*) FROM downloads WHERE downloaded_at >= ?', (cutoff,)).fetchone()[0],
        by_format=[dict(row) for row in connection.execute(
            'SELECT format, COUNT(*) AS count FROM downloads GROUP BY format ORDER BY count DESC')],
        by_template=[dict(row) for row in connection.execute(
            'SELECT template, COUNT(*) AS count FROM downloads GROUP BY template ORDER BY count DESC, template')],
        activity=[dict(row) for row in connection.execute(
            'SELECT template, format, downloaded_at FROM downloads ORDER BY id DESC LIMIT 20')],
    )


@accounts.get('/admin/members')
def members():
    account = current_account()
    if not account:
        return jsonify(error='Sign in to view the dashboard.'), 401
    if not account['admin']:
        return jsonify(error='Administrator access is required.'), 403
    page_value = request.args.get('page', '1')
    if not re.fullmatch(r'[1-9][0-9]{0,8}', page_value):
        return jsonify(error='Enter a valid page number.'), 400
    query = request.args.get('q', '').strip()
    if len(query) > 254:
        return jsonify(error='Search terms must be 254 characters or fewer.'), 400

    page = int(page_value)
    offset = (page - 1) * MEMBER_PAGE_SIZE
    where = 'WHERE admin = 0'
    parameters = ()
    if query:
        where += " AND (instr(lower(coalesce(name, '')), lower(?)) > 0 OR instr(lower(email), lower(?)) > 0)"
        parameters = (query, query)

    connection = db()
    with connection:
        connection.execute('BEGIN')
        total = connection.execute('SELECT COUNT(*) FROM accounts ' + where, parameters).fetchone()[0]
        rows = connection.execute(
            'SELECT id, name, email, created_at FROM accounts ' + where
            + ' ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?',
            (*parameters, MEMBER_PAGE_SIZE, offset),
        ).fetchall()
    return jsonify(members=[dict(row) for row in rows], total=total, page=page, page_size=MEMBER_PAGE_SIZE)


@click.command('create-admin')
@click.option('--email', prompt=True)
@click.password_option()
@with_appcontext
def create_admin(email, password):
    """Create a private administrator account from the server terminal."""
    email = clean_email(email)
    if not email or not valid_password(password):
        raise click.ClickException('Enter a valid email and a password of 10–128 characters.')
    connection = db()
    try:
        with connection:
            connection.execute(
                'INSERT INTO accounts (email, password_hash, admin, created_at, provider) VALUES (?, ?, 1, ?, ?)',
                (email, generate_password_hash(password), int(time.time()), 'email'),
            )
    except sqlite3.IntegrityError as error:
        raise click.ClickException('Use an email that is not registered already.') from error
    click.echo('Administrator account created.')


# TalentFreelancer ATS

Free Next.js frontend and Flask API for resume analysis, editing, building and export. Resume reports and edits are held in the current browser view. Guest ATS checks are free. Template editing and resume downloads require a free account. SQLite stores account credentials as password hashes, session references and download events. Resume documents are processed for the request. No paid API or external AI provider is required.

## Local Windows setup

Run setup.bat, then start-local.bat from this project directory. The frontend listens on http://localhost:3000 and the API health endpoint is http://localhost:5000/api/health. If a port is already in use, the corresponding process prints the error.

Run the API tests from the backend directory using venv\Scripts\python.exe -m unittest -v. Run npm run build from frontend to produce the static site in frontend/out.

## Accounts and administrator dashboard

Open http://localhost:3000/admin/ for first-time setup. Copy the one-time code from backend/instance/local-admin-setup, then choose a separate administrator email and password. The setup form is available only on localhost until an administrator exists. An administrator can also be created from the backend directory with venv\Scripts\python.exe -m flask --app app create-admin. The CLI prompts privately for a password.

The dashboard counts member signups and successful PDF, DOCX and TXT template download responses. Internal ATS preview generation, browser printing and guest ATS report downloads are excluded. The administrator-only Member signups table shows names, email addresses, and signup dates. Existing accounts that did not provide a name show “Name not provided.” The dashboard does not display resume text.

Signup requires a name, email address, and password. Sign in with an email address and password. Email ownership verification and password reset email are not configured.

## Deploy to cPanel when ready

1. In Application Manager, create a Python 3.11 Passenger application with backend as its app root and passenger_wsgi.py as its WSGI entry point. Use a dedicated HTTPS API hostname or a separately mounted HTTPS API path. Install backend/requirements.txt in the Passenger environment.
2. Set FRONTEND_ORIGIN and ACCOUNT_FRONTEND_URL to https://ats.talentfreelancer.com. Point ACCOUNT_DB at a persistent writable SQLite file outside the public document root, and back it up. Use a same-site API hostname such as api.talentfreelancer.com or mount the API under the frontend origin so browsers can send the secure session cookie. Set ATS_PDF_FONT to an absolute path to a TrueType font with coverage appropriate for the languages you support, if needed.
3. Before building the frontend with Node 22, set NEXT_PUBLIC_API_URL to the deployed API base without the application's trailing /api. Run npm ci and npm run build in frontend. Upload the contents of frontend/out to the configured document root for ats.talentfreelancer.com. Static deployment does not require a production Node process.
4. Configure HTTPS, a bounded request size and upstream timeouts in the host control panel or with the host operator. Verify how Passenger and the web server buffer multipart requests and retain logs. The application rate limit is per Python process and supplements host-level controls.
5. Verify the live health endpoint, cross-origin uploads, direct navigation, sitemap, reports and exports with synthetic data before announcing a launch.

## Analysis limitations

Scores are deterministic estimates. Keyword matching uses a curated vocabulary, limited aliases and conservative fuzzy matches. Wording checks cover common English patterns. Image-only PDFs require OCR before upload. PDF layout inspection covers page and image signals, while DOCX inspection also covers tables, columns, text boxes and header and footer references. Text-only rechecks compare both versions using the same available checks. PDF font coverage depends on installed fonts.


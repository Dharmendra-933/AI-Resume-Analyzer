import re
from collections import Counter

from matching import match
from parsing import heading, sections

WEIGHTS = {'ATS Compatibility': 25, 'Content Quality': 25, 'Skills and Keywords': 20,
           'Formatting': 15, 'Professional Impact': 15}
VALUES = {'pass': 1, 'warning': .5, 'fail': 0}
NOTE = 'TalentFreelancer ATS provides an independent compatibility estimate. It is not an official employer ATS score and does not guarantee interviews or employment.'
BULLET = re.compile(r'^\s*([•●▪◦*\-–]|\d+[.)])\s+')
ACTION = re.compile(r'^(achieved|analyzed|built|coordinated|created|cut|delivered|designed|developed|directed|earned|generated|implemented|improved|increased|launched|led|maintained|managed|organized|reduced|resolved|reviewed|saved|shipped|streamlined|supported|trained|wrote)\b', re.I)
METRIC = re.compile(r'\d[\d,.]*\s*(?:%|hours?\b|days?\b|users?\b|customers?\b|clients?\b|reports?\b|projects?\b|tickets?\b)|[$€£₹]\s*\d')
WEAK = re.compile(r'\b(responsible for|helped with|worked on|duties included|involved in)\b', re.I)
EMAIL = re.compile(r'[\w.+-]+@[\w.-]+\.[^\W\d_]{2,}', re.UNICODE)
PHONE = re.compile(r'(?<!\w)(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{2,5}[\s.-]?\d{3,5}(?!\w)')


def analyze(text, layout=None, job='', target=''):
    layout = layout or {}
    parts = sections(text)
    words = re.findall(r"\b[\w'-]+\b", text)
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    work = parts.get('Experience') or parts.get('Projects', '')
    bullets = [BULLET.sub('', line) for line in work.splitlines() if BULLET.match(line)]
    markers = {BULLET.match(line)[1] for line in lines if BULLET.match(line)}
    summary = parts.get('Summary', '')
    skills = parts.get('Skills', '')
    contact = parts['Personal Information']
    email = EMAIL.search(contact or text)
    phone = PHONE.search(contact)
    linkedin = re.search(r'linkedin\.com/in/[\w%-]+', text, re.I)
    portfolio = re.search(r'github\.com/[\w-]+|behance\.net/[\w-]+|https?://(?![^\s/]*linkedin\.com)[^\s]+', contact, re.I)
    matching = match(text, job)
    checks = []

    def add(name, good, why, fix, evidence='', *, critical=False, confidence='Rule-based'):
        status = 'not-applicable' if good is None else 'pass' if good else 'fail' if critical else 'warning'
        checks.append(dict(id=name.lower().replace(' ', '-'), category=category, name=name,
                           status=status, why=why, fix=fix, evidence=str(evidence)[:240],
                           priority='High' if critical else 'Medium', confidence=confidence))

    def example(pattern, collection=lines):
        return next((line for line in collection if re.search(pattern, line, re.I)), '')

    category = 'ATS Compatibility'
    add('Readable text', bool(words), 'Screening systems need extractable text.', 'Use a selectable-text resume.', f'{len(words)} words extracted', critical=True)
    add('Standard section headings', len(parts) >= 3, 'Recognizable headings help parsers organize content.', 'Use headings such as Experience, Education and Skills.')
    add('Experience or projects', bool(work), 'Relevant work establishes what you can do.', 'Add Experience, internships under Experience, or Projects.', critical=True)
    add('Education section', bool(parts.get('Education')), 'Education is easier to locate under a dedicated heading.', 'Add your relevant education or training.')
    add('Skills section', bool(skills), 'A dedicated list makes relevant skills easy to find.', 'Add a Skills section with skills you can demonstrate.')
    add('Email address', bool(email), 'Recruiters need a readable contact address.', 'Include a current email in the main document.', email[0] if email else '', critical=True)
    add('Phone number', bool(phone), 'A direct number gives recruiters another way to reach you.', 'Include a valid phone number if you want phone contact.', phone[0] if phone else '')
    add('Contact placement', bool(EMAIL.search(contact)) if email else None, 'Contact details in the opening body are easier to locate.', 'Place your email above the first section.')
    add('LinkedIn link format', bool(linkedin) if 'linkedin' in text.lower() else None, 'A complete profile URL is easier to follow.', 'Use a complete linkedin.com/in/ profile URL.')
    add('Portfolio URL', bool(portfolio) if re.search(r'design|developer|writer|architect', target, re.I) else None, 'Work samples may support this target role.', 'Include a public portfolio if you have one.')
    empty = [key for key, value in parts.items() if key != 'Personal Information' and not value]
    add('Empty sections', not empty, 'Empty headings interrupt the document structure.', 'Fill or remove unused sections.', ', '.join(empty))
    sensitive = example(r'^\s*(date of birth|marital status|passport number|social security number|aadhaar)\s*:')
    add('Unnecessary personal details', not sensitive, 'Sensitive information is rarely needed for initial screening.', 'Remove personal identifiers unless required.', sensitive.split(':')[0])

    category = 'Content Quality'
    add('Substantial content', len(words) >= 100, 'A resume needs enough detail to explain relevant experience.', 'Describe relevant work, training or projects.', f'{len(words)} words')
    add('Concise length', len(words) <= 1150, 'Recruiters benefit from concise, relevant detail.', 'Trim duplicate or unrelated material.', f'{len(words)} words')
    add('Professional summary', bool(summary) if len(words) > 200 else None, 'A focused summary can establish relevant experience quickly.', 'Add a short, role-focused summary if it adds useful context.')
    add('Summary length', 15 <= len(summary.split()) <= 90 if summary else None, 'A short summary is easier to scan.', 'Aim for two to four concise lines.', summary)
    filler = example(r'\b(in order to|at this point in time|very unique|various different)\b')
    add('Filler phrases', not filler, 'Filler obscures the meaning of a sentence.', 'Replace wordy phrases with shorter equivalents.', filler)
    long = next((line for line in lines if len(line.split()) > 45), '')
    add('Long descriptions', not long, 'Shorter descriptions are easier to scan.', 'Split lengthy descriptions into focused statements.', long)
    repeats = [line for line, count in Counter(line.casefold() for line in lines if len(line.split()) >= 5).items() if count > 1]
    add('Duplicate lines', not repeats, 'Repeated lines use space without adding evidence.', 'Show each accomplishment once.', next(iter(repeats), ''))
    typo = example(r'\b(teh|recieved|responsibilites|managment|mangement|acomplished)\b')
    add('Common spelling errors', not typo, 'Recognizable typos can distract and affect term matching.', 'Review the flagged spelling in context.', typo, confidence='Limited English typo list')
    repeated = example(r'\b([a-z]{3,})\s+\1\b')
    add('Repeated adjacent words', not repeated, 'Accidental repeated words interrupt reading.', 'Remove the duplicate word if accidental.', repeated)
    informal = example(r'\b(kinda|sorta|a bunch of|stuff like)\b')
    add('Professional tone', not informal, 'Specific language conveys scope more clearly.', 'Replace casual wording with the actual activity.', informal)

    category = 'Skills and Keywords'
    add('Skills list length', len(skills.split()) <= 90 if skills else None, 'A focused skills list keeps relevant strengths visible.', 'Keep the skills relevant to your target role.')
    duplicates = [item for item, count in Counter(x.strip().casefold() for x in re.split(r'[,;\n|]', skills) if x.strip()).items() if count > 1]
    add('Duplicate skills', not duplicates if skills else None, 'Repeated skills make the section harder to scan.', 'List each skill once.', ', '.join(duplicates))
    add('Scannable skills', len(skills.split()) < 9 or bool(re.search(r'[,;|\n•]', skills)) if skills else None, 'Separate entries are easier to identify.', 'Use lists or commas to separate skills.')
    add('Target keyword coverage', matching['score'] >= 70 if matching['score'] is not None else None,
        'Relevant job terms help communicate genuine role fit.', 'Use the job description’s terminology where it accurately describes your skills.',
        ', '.join(item['term'] for item in matching['missing'][:10]), confidence='Keyword overlap estimate')
    tools = [item for item in matching['matched'] + matching['missing'] if item['kind'] == 'tools']
    add('Requested tools', any(item in matching['matched'] for item in tools) if tools else None,
        'Named tools may be important screening terms.', 'Mention requested tools only where you have used them.', ', '.join(item['term'] for item in tools))

    category = 'Formatting'
    add('Bullet consistency', len(markers) <= 1 if markers else None, 'Consistent markers improve visual scanning.', 'Use one bullet style throughout.', ', '.join(sorted(markers)))
    suspicious = example(r'[\ufffd\u200b\u202e\u2066-\u2069]')
    add('Problematic characters', not suspicious, 'Replacement or invisible control characters can disrupt parsing.', 'Remove unexpected invisible or corrupted characters.', suspicious)
    decorated = example(r'[═━◆★✦]{3,}')
    add('Decorative character runs', not decorated, 'Decoration may be extracted as distracting text.', 'Replace decorative characters with whitespace.', decorated)
    date_styles = {'short' if len(month) == 3 else 'long' for month in re.findall(r'\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(?:19|20)\d{2}\b', work, re.I)}
    add('Date style consistency', len(date_styles) <= 1 if date_styles else None, 'Consistent dates help readers compare employment history.', 'Use either abbreviated or full month names consistently.')
    headings = [line.rstrip(':') for line in lines if heading(line)]
    add('Heading capitalization', len({line.isupper() for line in headings}) <= 1 if headings else None, 'Consistent headings create a clear visual hierarchy.', 'Choose title case or uppercase for all headings.')
    for key, name, limit, fix in [
        ('tables', 'Table layout', 0, 'Use standard paragraphs for core experience and skills.'),
        ('columns', 'Document columns', 1, 'Use a single column for the main resume.'),
        ('images', 'Embedded images', 0, 'Keep essential text outside images.'),
        ('textboxes', 'Text boxes and reading order', 0, 'Move text box content into the document body.'),
        ('header_footer', 'Headers and footers', 0, 'Keep contact details and core content in the main document.'),
        ('partial_text', 'PDF text across pages', 0, 'Verify that every resume page has selectable text.'),
        ('pages', 'PDF page length', 3, 'Prioritize relevant experience if your resume runs long.'),
    ]:
        add(name, layout[key] <= limit if key in layout else None,
            'This document feature can affect text extraction or review.', fix,
            layout.get(key, ''), confidence='Document inspection; actual parser behavior varies')

    category = 'Professional Impact'
    add('Experience detail', len(work.split()) >= 35 if work else None, 'Descriptions show what you contributed.', 'Describe the action, scope and outcome for relevant work.')
    add('Scannable experience bullets', bool(bullets) if work else None, 'Bullets help a reviewer find the main contributions.', 'Present key accomplishments as short bullets.')
    add('Action verb openings', sum(bool(ACTION.match(line)) for line in bullets) / len(bullets) >= .5 if bullets else None,
        'Action verbs make your contribution clear.', 'Start bullets with verbs describing what you actually did.', next((line for line in bullets if not ACTION.match(line)), ''))
    weak = example(WEAK.pattern, work.splitlines())
    add('Weak experience phrases', not weak if work else None, 'Vague phrasing can hide what you contributed.', 'Replace the phrase with the specific action you performed.', weak)
    passive = example(r'\b(?:was|were|been)\s+(?:assigned|asked|required|tasked|given)\b', work.splitlines())
    add('Passive constructions', not passive if work else None, 'Active phrasing can make responsibilities clearer.', 'Name your action directly while preserving the facts.', passive, confidence='Limited English phrase patterns')
    metric = METRIC.search(work)
    add('Measurable achievements', bool(metric) if work else None, 'Numbers can show scope or the result of an action.', 'Add a verified metric only if you can support it.', metric[0] if metric else '')
    starts = Counter(line.split()[0].casefold() for line in bullets if line.split())
    repeat = next((word for word, count in starts.items() if count >= 3), '')
    add('Varied bullet openings', not repeat if len(bullets) >= 3 else None, 'Repeated openings can make accomplishments blend together.', 'Choose accurate verbs that describe each contribution.', repeat)
    tiny = next((line for line in bullets if len(line.split()) < 4), '')
    add('Specific bullet details', not tiny if bullets else None, 'Very short bullets can leave out context.', 'State what you worked on and why it mattered.', tiny)

    groups = []
    weighted_sum = total_weight = 0
    for label, weight in WEIGHTS.items():
        members = [item for item in checks if item['category'] == label]
        applicable = [VALUES[item['status']] for item in members if item['status'] in VALUES]
        percent = 100 * sum(applicable) / len(applicable) if applicable else None
        if percent is not None:
            weighted_sum += percent * weight
            total_weight += weight
        groups.append(dict(name=label, score=round(percent) if percent is not None else None,
                           weight=weight, checks=members))
    score = round(weighted_sum / total_weight) if total_weight else 0
    labels = [(90, 'Excellent'), (75, 'Strong'), (60, 'Needs improvement'),
              (40, 'Significant improvements recommended'), (0, 'Major issues detected')]
    counts = Counter(item['status'] for item in checks)
    return dict(score=score, rating=next(label for lower, label in labels if score >= lower),
                groups=groups, checks=checks, counts=dict(counts), applicable=len(checks) - counts['not-applicable'],
                match=matching['score'], keywords=matching, missing=[item['term'] for item in matching['missing']],
                text=text, sections=parts, layout=layout, target=target, note=NOTE,
                stats=dict(words=len(words), lines=len(lines), pages=layout.get('pages'), bullets=len(bullets)),
                limitations=['Layout checks require supported document metadata.', 'English wording checks use limited patterns.',
                             'Keyword matching measures overlap and cannot verify qualifications.'])


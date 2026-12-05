import re
import unicodedata
from rapidfuzz.fuzz import ratio

TERMS = {
    'tools': 'python|java|javascript|typescript|react|next.js|node.js|flask|django|sql|postgresql|mysql|mongodb|excel|power bi|tableau|aws|azure|gcp|docker|kubernetes|git|linux|salesforce|sap|figma|photoshop|jira|quickbooks|c++|c#|.net|r',
    'hard skills': 'data analysis|machine learning|project management|financial modeling|accounting|bookkeeping|copywriting|seo|customer service|recruiting|digital marketing|quality assurance|inventory management|data visualization|software development|risk management|budgeting|patient care|data entry|networking|rest api|unit testing',
    'soft skills': 'communication|leadership|collaboration|teamwork|problem solving|time management|attention to detail|adaptability|negotiation|mentoring',
    'qualifications': "bachelor's degree|master's degree|phd|mba|pmp|cpa|registered nurse|certification",
}
ALIASES = {
    'javascript': ['js', 'ecmascript'], 'postgresql': ['postgres'], 'node.js': ['nodejs', 'node js'],
    'aws': ['amazon web services'], 'gcp': ['google cloud platform'], 'power bi': ['powerbi'],
    'react': ['reactjs', 'react.js'], "bachelor's degree": ['bachelors degree', 'bachelor of'],
    "master's degree": ['masters degree', 'master of'], 'quality assurance': ['qa'],
}
STOP = set('about ability across along also applicant apply based best build business candidate company day degree demonstrate description develop drive effective environment equal excellent ensure experience first help high ideal including industry join knowledge looking maintain make minimum must need offer opportunity other people position preferred provide relevant required requirements responsibilities role seeking skills strong support team using what where work working world years'.split())


def normalize(text):
    return unicodedata.normalize('NFKC', text).casefold().replace('’', "'").replace('-', ' ')


def contains(text, term):
    return any(re.search(r'(?<!\w)' + re.escape(a) + r'(?!\w)', text)
               for a in [term, *ALIASES.get(term, [])])


def match(text, job):
    source, target = normalize(text), normalize(job)
    tokens = set(re.findall(r'\b[a-z][a-z0-9]{3,}\b', source))
    items = []
    seen = set()
    for kind, vocabulary in TERMS.items():
        for term in vocabulary.split('|'):
            if term != 'r' and contains(target, term):
                items.append((term, kind, 2))
                seen.update(re.findall(r'\b\w+\b', term))
                seen.update(word for a in ALIASES.get(term, []) for word in a.split())
    candidates = re.findall(r'\b[a-z][a-z0-9]{3,}\b', target)
    counts = {word: 0 for word in candidates if word not in STOP and word not in seen}
    for word in candidates:
        if word in counts:
            counts[word] += 1
    selected = sorted(counts, key=lambda term: (-counts[term], term))
    items.extend((term, 'job terms', 1) for term in selected[:max(0, min(12, 20 - len(items)))]
                 if not items or counts[term] > 1)
    matches, missing = [], []
    for term, kind, weight in items:
        exact = contains(source, term) or (kind == 'job terms' and any(
            contains(source, term + suffix) for suffix in ('s', 'es')))
        fuzzy = not exact and kind == 'job terms' and len(term) >= 7 and any(
            token[0] == term[0] and ratio(term, token, score_cutoff=90) for token in tokens)
        evidence = next((line.strip()[:220] for line in text.splitlines()
                         if contains(normalize(line), term)), '')
        (matches if exact or fuzzy else missing).append(
            dict(term=term, kind=kind, weight=weight, evidence=evidence, approximate=bool(fuzzy)))
    total = sum(item[2] for item in items)
    score = round(100 * sum(item['weight'] for item in matches) / total) if total else None
    return dict(score=score, matched=matches, missing=missing)


import re

from analysis_engine import METRIC, WEAK
from parsing import heading

SAFE = (
    (r'\bin order to\b', 'to', 'Shorten the phrase'),
    (r'\bat this point in time\b', 'now', 'Remove filler'),
    (r'\bvarious different\b', 'various', 'Remove redundant wording'),
    (r'\bteh\b', 'the', 'Correct spelling'),
    (r'\brecieved\b', 'received', 'Correct spelling'),
    (r'\bresponsibilites\b', 'responsibilities', 'Correct spelling'),
    (r'\bmanagment\b', 'management', 'Correct spelling'),
    (r'\bthe the\b', 'the', 'Remove an accidental repetition'),
)


def suggest(text):
    changes = []
    active = None
    for index, line in enumerate(text.splitlines()):
        if heading(line):
            active = heading(line)
        if not active or not line.strip():
            continue
        edited = re.sub(r'^(\s*)[●▪◦*–-]\s+', r'\1• ', line)
        reasons = ['Standardize the bullet marker'] if edited != line else []
        for pattern, replacement, reason in SAFE:
            edited, count = re.subn(pattern, lambda found: replacement.capitalize()
                                    if found[0][0].isupper() else replacement, edited, flags=re.I)
            if count:
                reasons.append(reason)
        if edited != line:
            changes.append(dict(id=f'safe-{index}', line=index, before=line, after=edited,
                                reason=' · '.join(dict.fromkeys(reasons)), safe=True))
        if active in ('Experience', 'Projects') and WEAK.search(line):
            changes.append(dict(id=f'verify-{index}', line=index, before=line, after='',
                                reason='What action did you take and what did it accomplish? Rewrite this line with your own details.', safe=False))
    if 'Experience' in text and not METRIC.search(text):
        changes.append(dict(id='scope', line=None, before='', after='',
                            reason='Can you verify a result, time saved, audience size, or volume of work? Add it to the relevant bullet if available.', safe=False))
    return changes


class RuleBasedProvider:
    name = 'Rule-based'
    suggest = staticmethod(suggest)


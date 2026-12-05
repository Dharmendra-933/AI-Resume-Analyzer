'use client';

import {useEffect, useState} from 'react';
import {ClipboardList, FileText, MessageCircle, Target} from 'lucide-react';
import {Footer, Header, request} from '../product';

const toolLinks = [
  ['keywords', 'Job Keyword Finder', Target],
  ['cover-letter', 'Cover Letter Builder', FileText],
  ['interview', 'Interview Prep', MessageCircle],
  ['applications', 'Application Tracker', ClipboardList],
];

function downloadText(name, content, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Keywords() {
  const [report, setReport] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  async function compare(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = data.get('resume').trim();
    const job = data.get('job').trim();
    setReport(null);
    setError('');
    if (!text || !job) return setError('Add both your resume text and the job description.');
    setStatus('Comparing resume and job keywords…');
    try {
      setReport(await (await request('match', {text, job})).json());
    } catch (failure) {
      setError(failure.message);
    } finally {
      setStatus('');
    }
  }

  return <section className="section panel career-tool" id="keywords">
    <h2>Job Keyword Finder</h2><p>Compare your resume with a job description and see which terms overlap.</p>
    <form onSubmit={compare}>
      <div className="split"><label>Resume text<textarea name="resume" required maxLength={60000}/></label>
        <label>Job description<textarea name="job" required maxLength={20000}/></label></div>
      <button disabled={!!status} type="submit">Compare keywords</button>
    </form>
    {status && <p role="status">{status}</p>}{error && <p className="fail" role="alert">{error}</p>}
    {report && <div className="tool-output" aria-live="polite">
      <h3>{report.score === null ? 'No usable keywords found' : 'Keyword match · ' + report.score + '%'}</h3>
      {report.score !== null && <div className="split">{['matched', 'missing'].map(kind => <div key={kind}>
        <h4>{kind === 'matched' ? 'Matched terms' : 'Missing terms'}</h4>
        {report[kind].length ? <ul>{report[kind].map(item => <li key={item.term}>
          <strong>{item.term}</strong> · {item.kind}{item.approximate && ' · approximate match'}
          {item.evidence && <small className="tool-evidence">{item.evidence}</small>}
        </li>)}</ul> : <p>None detected.</p>}
      </div>)}</div>}
      {!!report.missing.length && <p>Add a missing term only if it reflects experience or a skill you can demonstrate.</p>}
    </div>}
  </section>;
}

function CoverLetter() {
  const [letter, setLetter] = useState(null);
  const [feedback, setFeedback] = useState('');
  function draft(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const get = name => data.get(name).trim();
    const name = get('name');
    const role = get('role');
    const company = get('company');
    if (!name || !role || !company || !get('evidence')) {
      setFeedback('Add your name, target role, company, and a relevant accomplishment.');
      return;
    }
    setLetter([
      'Dear ' + (get('recipient') || 'Hiring Team') + ',',
      'I’m applying for the ' + role + ' role at ' + company + '.',
      get('evidence'),
      get('motivation'),
      'Thank you for considering my application. I’d welcome the opportunity to discuss how my experience relates to the role.',
      'Sincerely,\n' + name,
    ].filter(Boolean).join('\n\n'));
    setFeedback('');
  }

  return <section className="section panel career-tool" id="cover-letter">
    <h2>Cover Letter Builder</h2><p>Build an editable letter from your own experience and reasons for applying.</p>
    <form onSubmit={draft}>
      <div className="split"><label>Your name<input name="name" maxLength={120} required/></label>
        <label>Target role<input name="role" maxLength={160} required/></label>
        <label>Company<input name="company" maxLength={160} required/></label>
        <label>Hiring contact (optional)<input name="recipient" maxLength={120}/></label></div>
      <label>Relevant accomplishment<textarea name="evidence" maxLength={1800} required placeholder="Describe what you did and the result in one or two sentences."/></label>
      <label>Why you want this role (optional)<textarea name="motivation" maxLength={1000}/></label>
      <button type="submit">{letter !== null ? 'Regenerate letter' : 'Draft cover letter'}</button>
    </form>
    {feedback && <p role="status">{feedback}</p>}
    {letter !== null && <div className="tool-output"><label>Edit your cover letter<textarea className="letter-editor" value={letter} onChange={event => setLetter(event.target.value)}/></label>
      <button type="button" className="secondary" disabled={!letter.trim()} onClick={() => downloadText('cover-letter.txt', letter)}>Download TXT</button></div>}
  </section>;
}

const interviewQuestions = {
  Behavioral: [
    'Tell me about a time you took ownership of a difficult task.',
    'Describe a disagreement on a team and how you handled it.',
    'Tell me about an outcome that fell short of your goal and what you changed.',
    'Give an example of getting useful feedback and putting it into practice.',
  ],
  'Role skills': [
    'Walk me through a project that shows you can succeed in this role.',
    'What tools or methods would you use to solve a common problem in this role?',
    'How do you review the quality of your work before handing it over?',
    'Describe a trade-off you made between speed and quality.',
  ],
  Leadership: [
    'Tell me about a time you set priorities with limited resources.',
    'How did you help someone improve their performance?',
    'Describe how you handled a major change that affected your team.',
    'Tell me about a decision you made with incomplete information.',
  ],
};

function Interview() {
  const [role, setRole] = useState('');
  const [type, setType] = useState('Behavioral');
  const [index, setIndex] = useState(0);
  const [notes, setNotes] = useState({});
  const questions = interviewQuestions[type];
  const key = type + ':' + index;
  const guide = type === 'Role skills' ? ['Problem', 'Approach', 'Trade-off', 'Outcome'] : ['Situation', 'Task', 'Action', 'Result'];

  return <section className="section panel career-tool" id="interview">
    <h2>Interview Prep</h2><p>Practice common questions and outline your answers using examples from your experience.</p>
    <div className="split">
      <label>Role you’re preparing for<input value={role} onChange={event => setRole(event.target.value)} maxLength={160} placeholder="e.g. Product Designer"/></label>
      <label>Question type<select value={type} onChange={event => {setType(event.target.value);setIndex(0)}}>
        {Object.keys(interviewQuestions).map(item => <option key={item}>{item}</option>)}
      </select></label>
    </div>
    <div className="tool-output">
      <small>{role.trim() && role.trim() + ' · '}Question {index + 1} of {questions.length}</small>
      <h3>{questions[index]}</h3>
      <div className="split">{guide.map(label => <label key={label}>{label}<textarea aria-label={label} value={notes[key]?.[label] || ''} maxLength={1500}
        onChange={event => setNotes(current => ({...current, [key]: {...current[key], [label]: event.target.value}}))}/></label>)}</div>
      <div className="actions">
        <button className="secondary" type="button" disabled={!index} onClick={() => setIndex(index - 1)}>Previous question</button>
        <button className="secondary" type="button" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>Next question</button>
        <button className="secondary" type="button" disabled={!Object.values(notes[key] || {}).some(value => value.trim())}
          onClick={() => downloadText('interview-practice.txt', [role, questions[index], ...guide.map(label => label + ': ' + (notes[key]?.[label] || ''))].filter(Boolean).join('\n\n'))}>Download this answer</button>
      </div>
    </div>
  </section>;
}

const trackerKey = 'talentfreelancer.applications.v1';
const stages = ['Saved', 'Applied', 'Interview', 'Offer', 'Closed'];

function Tracker() {
  const [records, setRecords] = useState([]);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('All stages');
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(trackerKey) || '[]');
      if (Array.isArray(data)) setRecords(data.filter(item => item && typeof item.id === 'string' &&
        typeof item.role === 'string' && typeof item.company === 'string' && stages.includes(item.stage)));
    } catch {
      setNotice('Saved applications could not be read in this browser.');
    }
    setReady(true);
  }, []);

  function save(next) {
    setRecords(next);
    try {
      localStorage.setItem(trackerKey, JSON.stringify(next));
      setNotice('');
    } catch {
      setNotice('Browser storage is unavailable. Export your entries before closing this page.');
    }
  }

  function add(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const role = data.get('role').trim();
    const company = data.get('company').trim();
    if (!role || !company) return setNotice('Enter both a role and a company.');
    save([{id: crypto.randomUUID(), role, company, stage: data.get('stage'), date: data.get('date')}, ...records]);
    setFilter('All stages');
    form.reset();
  }

  const shown = records.filter(item => filter === 'All stages' || item.stage === filter);
  return <section className="section panel career-tool" id="applications">
    <h2>Application Tracker</h2><p>Keep job applications and follow-up dates in this browser. Export a copy when you need a backup.</p>
    <form onSubmit={add}>
      <div className="split"><label>Role<input name="role" required maxLength={160}/></label>
        <label>Company<input name="company" required maxLength={160}/></label>
        <label>Application stage<select name="stage">{stages.map(stage => <option key={stage}>{stage}</option>)}</select></label>
        <label>Follow-up date (optional)<input name="date" type="date"/></label></div>
      <button type="submit" disabled={!ready}>Add application</button>
    </form>
    {notice && <p role="status">{notice}</p>}
    <div className="tool-output">
      <div className="actions"><label>Filter applications<select value={filter} onChange={event => setFilter(event.target.value)}>
        {['All stages', ...stages].map(stage => <option key={stage}>{stage}</option>)}
      </select></label><button type="button" className="secondary" disabled={!records.length}
        onClick={() => downloadText('job-applications.json', JSON.stringify(records, null, 2), 'application/json')}>Export applications</button></div>
      {!shown.length && <p>{ready ? 'No applications in this view.' : 'Loading saved applications…'}</p>}
      {shown.map(item => <article className="tracker-entry" key={item.id}>
        <div><h3>{item.role}</h3><p>{item.company}</p></div>
        <label>Stage<select aria-label={'Stage for ' + item.role} value={item.stage}
          onChange={event => save(records.map(record => record.id === item.id ? {...record, stage: event.target.value} : record))}>
          {stages.map(stage => <option key={stage}>{stage}</option>)}
        </select></label>
        <label>Follow-up date<input type="date" aria-label={'Follow-up for ' + item.role} value={item.date || ''}
          onChange={event => save(records.map(record => record.id === item.id ? {...record, date: event.target.value} : record))}/></label>
        <button type="button" className="secondary" aria-label={'Remove ' + item.role}
          onClick={() => save(records.filter(record => record.id !== item.id))}>Remove</button>
      </article>)}
    </div>
  </section>;
}

export default function CareerTools() {
  return <><Header/><main className="frame career-tools">
    <section className="gallery-intro"><h1>Career Tools</h1>
      <p>Tailor your application, practice your answers, and track each role you apply for.</p>
      <nav className="actions career-nav" aria-label="Career tools">{toolLinks.map(([id, name, Icon]) =>
        <a className="button secondary" key={id} href={'#' + id}><Icon size={17}/>{name}</a>)}</nav>
    </section>
    <Keywords/><CoverLetter/><Interview/><Tracker/>
  </main><Footer/></>;
}

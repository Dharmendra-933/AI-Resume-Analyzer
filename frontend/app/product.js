'use client';

import {useEffect, useRef, useState} from 'react';
import Preview, {ColorSwatches, sectionName, sectionNames, templateById, templateFamilies, templates} from './resume-preview';
import {sampleFor} from './resume-samples';
import {AccountForm} from './account/form';
import {accountLink, apiBase, useAccount} from './account-client';
import {Activity, ArrowRight, Check, ChevronDown, ClipboardList, Download, FileText, Fingerprint, Menu, ScanLine, ShieldCheck, Sparkles, Target, UploadCloud} from 'lucide-react';

const api = apiBase;
const demoText = "Jordan Avery\njordan@example.test | (202) 555-0148\n\nSummary\nOperations analyst with experience improving internal reporting and coordinating process changes across support teams.\n\nExperience\nOperations Analyst · Example Studio · 2022–2025\n- Created weekly reports for 5 teams in order to track service reliability.\n- Helped with customer onboarding and updated internal documentation.\n- Reduced ticket backlog by 18% over six months.\n\nEducation\nBSc in Business Administration\n\nSkills\nExcel, SQL, data analysis, communication";
const demoJob = 'Operations analyst with SQL, Excel, Tableau, project management, data analysis and communication skills.';
const names = ['ATS Compatibility', 'Content Quality', 'Skills and Keywords', 'Formatting', 'Professional Impact'];
const tabs = ['Overview', ...names.slice(0, 4), 'Resume Improvement'];
export const faqs = [
  ['Is TalentFreelancer ATS free?', 'Yes. Run resume checks as a guest, or create a free account to edit and download your resume.'],
  ['Which files can I upload?', 'Upload a PDF, DOCX or TXT file of up to 5 MB, or paste your resume. Scanned PDFs need OCR before upload.'],
  ['Do I need a job description?', 'A job description is optional. Add one to see matched and missing terms alongside general resume checks.'],
  ['What does the ATS score mean?', 'It is an independent estimate based on weighted, rule-based checks. Employer systems and hiring decisions vary.'],
  ['How do you handle my resume?', 'The service processes your input for the request and does not intentionally retain resumes. Your working report stays in the current browser view.'],
  ['Will the studio add skills or accomplishments?', 'Suggestions preserve your facts. Edits that need additional details ask you to supply them.'],
];

export async function request(path, payload) {
  const form = payload instanceof FormData;
  const response = await fetch(api + '/api/' + path, {
    method: 'POST', credentials: 'include', body: form ? payload : JSON.stringify(payload),
    headers: form ? undefined : {'Content-Type': 'application/json'},
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'The service could not process the request.');
  }
  return response;
}

export function Header() {
  const [open, setOpen] = useState(false);
  const {account} = useAccount();
  return <header className="site-header"><div className="frame nav-row">
    <a className="logo" href="/"><span className="logo-mark"><ScanLine size={21}/></span>TalentFreelancer <b>ATS</b></a>
    <button className="mobile-menu secondary" type="button" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}><Menu size={19}/><span>Menu</span></button>
    <nav id="main-nav" aria-label="Main navigation" className={open ? 'open' : ''} onClick={() => setOpen(false)}>
      <a href="/ats-checker/">ATS Checker</a><a href="/resume-templates/">Templates</a><a href="/resume-improver/">Resume Improver</a><a href="/tools/">Tools</a><a href="/how-it-works/">How It Works</a><a href="/faq/">FAQ</a>
      {account ? <><a href="/account/">Account</a>{account.admin && <a href="/admin/">Dashboard</a>}</> :
        <a href={accountLink('/resume-templates/', false)}>Sign in</a>}
    </nav>
    <a className="button nav-cta" href="/#checker">Check My Resume</a>
  </div></header>;
}

export function Footer() {
  return <footer className="site-footer"><div className="frame footer-row"><a className="logo" href="/"><span className="logo-mark"><ScanLine size={20}/></span>TalentFreelancer <b>ATS</b></a>
    <nav aria-label="Footer navigation"><a href="/resume-builder/">Resume Builder</a><a href="/resume-templates/">Templates</a><a href="/tools/">Career Tools</a><a href="/resume-guides/">Resume Guides</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/contact/">Contact</a></nav>
  </div></footer>;
}

export function FAQ() {
  return <div className="faq-list">{faqs.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={18}/></summary><p>{answer}</p></details>)}</div>;
}

function uploadResume(payload, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', api + '/api/analyze');
    xhr.timeout = 45000;
    xhr.responseType = 'json';
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress('Uploading resume… ' + Math.round(100 * event.loaded / event.total) + '%');
    };
    xhr.upload.onload = () => onProgress('Reading the document and running ATS checks…');
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response) resolve(xhr.response);
      else reject(new Error(xhr.response?.error || 'The service could not analyze this resume.'));
    };
    xhr.onerror = () => reject(new Error('Could not connect to the resume analysis service.'));
    xhr.ontimeout = () => reject(new Error('Resume analysis timed out. Try again with a simpler file.'));
    xhr.send(payload);
  });
}

function Ring({score}) {
  return <div className="ring" role="img" aria-label={score + ' out of 100'} style={{'--score': score + '%'}}>
    <span><strong>{score}</strong><small>/ 100</small></span>
  </div>;
}

function Sample({onRun}) {
  const [view, setView] = useState('Score');
  return <article className="sample panel" id="sample">
    <div className="sample-top"><span><ClipboardList size={18}/> ATS report</span><small>Example report</small></div>
    <div className="sample-inner"><div className="score-row"><Ring score={82}/><div><span className="muted">Overall ATS score</span><h3>Strong</h3><p>A few focused edits could make this resume more effective.</p></div></div>
      <div className="switcher" aria-label="Sample report views">{['Score', 'Keywords', 'Issues'].map(label => <button type="button" key={label} aria-pressed={view === label} onClick={() => setView(label)}>{label}</button>)}</div>
      {view === 'Score' && <div className="meters">{[['ATS compatibility', 92], ['Content quality', 78], ['Keyword relevance', 70]].map(([name, value]) => <div key={name}><label>{name}<b>{value}/100</b></label><progress aria-label={name} value={value} max={100}/></div>)}</div>}
      {view === 'Keywords' && <div className="sample-findings"><p className="positive">Matched · SQL, Excel, data analysis</p><p className="caution">Missing · Tableau, project management</p><p>Use those terms if they reflect your experience.</p></div>}
      {view === 'Issues' && <div className="sample-findings"><p className="positive">Passed · Readable text and standard headings</p><p className="caution">Review · Mixed bullet formatting</p><p>Use consistent bullets and lead each one with a specific action.</p></div>}
      <button type="button" className="link-button" onClick={onRun}>Run this example <ArrowRight size={15}/></button>
    </div>
  </article>;
}

function DownloadButtons({download}) {
  return <div className="actions">{['pdf', 'docx', 'txt'].map(kind => <button className="secondary" type="button" key={kind} onClick={() => download(kind)}><Download size={16}/>{kind.toUpperCase()}</button>)}<button type="button" className="secondary" onClick={() => window.print()}>Print preview</button></div>;
}

function Builder({draft, commit, template, setTemplate, download}) {
  const parseSections = value => {
    const parts = [{name: 'Personal Information', value: ''}];
    for (const line of value.split('\n')) {
      const name = sectionName(line);
      if (name && name !== 'Personal Information') parts.push({name, value: ''});
      else parts.at(-1).value += line + '\n';
    }
    return parts.map(item => ({...item, value: item.value.trim()}));
  };
  const [parts, setParts] = useState(() => parseSections(draft));
  const [selected, setSelected] = useState('Summary');
  const available = sectionNames.filter(name => !parts.some(part => part.name === name));
  function update(next) {
    setParts(next);
    commit(next.map(item => (item.name === 'Personal Information' ? '' : item.name + '\n') + item.value).join('\n\n').trim());
  }
  function move(index, offset) {
    const next = [...parts];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    update(next);
  }
  return <div className="split builder"><div>
    {parts.map((item, index) => <div className="builder-section" key={item.name + index}>
      <label>{item.name}<textarea maxLength={30000} value={item.value} onChange={e => update(parts.map((part, i) => i === index ? {...part, value: e.target.value} : part))}/></label>
      {index > 0 && <div className="actions"><button className="secondary" type="button" disabled={index < 2} onClick={() => move(index, -1)}>Move up</button><button className="secondary" type="button" disabled={index === parts.length - 1} onClick={() => move(index, 1)}>Move down</button><button className="secondary" type="button" onClick={() => update(parts.filter((_, i) => i !== index))}>Remove</button></div>}
    </div>)}
    {!!available.length && <div className="actions"><label>Section to add<select value={available.includes(selected) ? selected : available[0]} onChange={e => setSelected(e.target.value)}>{available.map(item => <option key={item}>{item}</option>)}</select></label><button type="button" onClick={() => update([...parts, {name: available.includes(selected) ? selected : available[0], value: ''}])}>Add section</button></div>}
  </div><div className="builder-preview"><label>Resume template<select value={template} onChange={e => setTemplate(e.target.value)}>{['Simple', 'Modern', 'Executive'].map(category => <optgroup key={category} label={category}>{templates.filter(item => item.category === category).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></label><ColorSwatches variants={templateFamilies.get(templateById.get(template).family)} selected={template} onSelect={setTemplate} label="Template colors"/><div className="builder-paper"><Preview text={draft} template={template}/></div><DownloadButtons download={download}/></div></div>;
}

export default function Product({mode = 'home'}) {
  const {account, loading: accountLoading} = useAccount();
  const [input, setInput] = useState('Upload file');
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [job, setJob] = useState('');
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState('Overview');
  const [source, setSource] = useState(null);
  const [history, setHistory] = useState({items: [''], index: 0});
  const [comparison, setComparison] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [rejected, setRejected] = useState([]);
  const [template, setTemplate] = useState('classic');
  const [builderSeed, setBuilderSeed] = useState(0);
  const [sampleLoaded, setSampleLoaded] = useState(false);
  useEffect(() => {
    if (mode !== 'builder') return;
    const requested = new URLSearchParams(window.location.search).get('template');
    const design = templateById.get(requested);
    if (!design) return;
    setTemplate(design.id);
    setHistory({items: [sampleFor(design)], index: 0});
    setBuilderSeed(1);
    setSampleLoaded(true);
  }, [mode]);
  const [builder, setBuilder] = useState(mode === 'builder');
  const [showStudio, setShowStudio] = useState(mode === 'improver' || mode === 'builder');
  const fileInput = useRef(null);
  const draft = history.items[history.index];

  function choose(candidate) {
    if (!candidate) return;
    if (!/\.(pdf|docx|txt)$/i.test(candidate.name) || candidate.size > 5 * 1024 * 1024 || !candidate.size) {
      setError('Choose a non-empty PDF, DOCX or TXT file up to 5 MB.');
      return;
    }
    setFile(candidate);
    setError('');
  }

  function commit(next) {
    setComparison(null);
    setHistory(current => {
      if (current.items[current.index] === next) return current;
      const items = [...current.items.slice(0, current.index + 1), next].slice(-80);
      return {items, index: items.length - 1};
    });
  }

  function jump(id) {
    window.requestAnimationFrame(() => {
      const element = document.getElementById(id);
      element?.focus({preventScroll: true});
      element?.scrollIntoView({behavior: 'smooth', block: 'start'});
    });
  }

  async function run(event, example = false) {
    event?.preventDefault();
    if (status) return;
    setError('');
    let payload = {text: example ? demoText : text, job: example ? demoJob : job, target: example ? 'Operations analyst' : target};
    if (!example && input === 'Upload file') {
      if (!file) return setError('Choose a resume file or switch to Paste text.');
      payload = new FormData();
      payload.append('resume', file);
      payload.append('job', job);
      payload.append('target', target);
    } else if (!payload.text.trim()) return setError('Paste your resume text to continue.');

    setStatus(file && !example && input === 'Upload file' ? 'Uploading and reading your document…' : 'Analyzing resume text…');
    try {
      const report = payload instanceof FormData
        ? await uploadResume(payload, setStatus)
        : await (await request('analyze', payload)).json();
      const settings = {job: example ? demoJob : job, target: example ? 'Operations analyst' : target};
      setResult(report);
      setSource({payload, settings, example});
      setTab('Overview');
      setHistory({items: [report.text], index: 0});
      setSuggestions([]);
      setRejected([]);
      setComparison(null);
      setShowStudio(false);
      jump('report');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setStatus('');
    }
  }

  async function getSuggestions(value = draft) {
    if (!value.trim() || status) return;
    setStatus('Reviewing wording and bullet formatting…');
    setError('');
    try {
      const response = await (await request('improve', {text: value})).json();
      setSuggestions(response.suggestions);
      setRejected([]);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setStatus('');
    }
  }

  function studio() {
    setBuilder(false);
    setShowStudio(true);
    jump('studio');
    if (account && draft.trim()) getSuggestions();
  }

  function apply(items) {
    const lines = draft.split('\n');
    for (const item of items) {
      if (item.safe && lines[item.line] === item.before) lines[item.line] = item.after;
    }
    commit(lines.join('\n'));
  }

  function step(offset) {
    setComparison(null);
    setHistory(current => ({...current, index: current.index + offset}));
  }

  async function recheck() {
    if (!draft.trim() || status) return;
    setStatus('Rechecking resume content…');
    setError('');
    try {
      const settings = source?.settings || {job, target};
      const check = value => request('recheck', {...settings, text: value}).then(response => response.json());
      const updated = await check(draft);
      const baseline = result ? (Object.keys(result.layout).length ? await check(result.text) : result) : null;
      setComparison({updated, baseline});
    } catch (failure) {
      setError(failure.message);
    } finally {
      setStatus('');
    }
  }

  async function checkTemplate() {
    if (!draft.trim() || status) return;
    setError('');
    setComparison(null);
    setStatus('Generating your template PDF…');
    try {
      const pdf = await (await request('export/preview-pdf', {text: draft, template})).blob();
      const payload = new FormData();
      payload.append('resume', pdf, 'resume.pdf');
      payload.append('job', source?.settings.job ?? job);
      payload.append('target', source?.settings.target ?? target);
      setStatus('Checking the text and structure of your PDF…');
      const updated = await (await request('analyze', payload)).json();
      setComparison({updated, template, draft, job});
      jump('template-check-result');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setStatus('');
    }
  }

  async function download(kind) {
    setError('');
    try {
      const payload = kind === 'report' ? source.payload : {text: draft, template};
      const response = await request('export/' + kind, payload);
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = kind === 'report' ? 'talentfreelancer-ats-report.pdf' : 'resume.' + kind;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure.message);
    }
  }

  const activeSuggestions = suggestions.filter(item => !rejected.includes(item.id) &&
    (item.line === null || draft.split('\n')[item.line] === item.before));
  const shortlist = result?.checks.filter(item => ['fail', 'warning'].includes(item.status)).sort((a, b) => Number(b.status === 'fail') - Number(a.status === 'fail'));
  const checks = tab === 'Overview' ? shortlist?.slice(0, 6) : result?.checks.filter(item => item.category === (tab === 'Resume Improvement' ? 'Professional Impact' : tab));
  const isHome = mode === 'home';

  return <><Header/><main className="frame">
    {isHome && <section className="hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> Free ATS resume checker</div><h1>Check your resume’s ATS score.<br/><em>Improve it. Get job-ready.</em></h1>
      <p>Discover resume mistakes, identify missing keywords and improve your resume with actionable recommendations — completely free.</p>
      <div className="actions"><a href="#checker" className="button">Check My Resume — Free <ArrowRight size={17}/></a><a href="#sample" className="button secondary">View Sample Report</a></div>
      <ul className="trust"><li><Check size={16}/>100% Free</li><li><Check size={16}/>Free guest ATS check</li><li><ShieldCheck size={16}/>Privacy-focused</li><li><FileText size={16}/>PDF and DOCX support</li></ul>
    </div><Sample onRun={() => run(null, true)}/></section>}
    {(isHome || mode === 'checker') && <section className="section" id="checker"><div className="section-heading"><span className="kicker">Resume analysis</span>{isHome ? <h2>Check your resume</h2> : <h1>Check your resume</h1>}<p>Add your resume and optionally compare it with a role.</p></div>
      <form className="panel checker" onSubmit={run}>
        <div className="split"><div><h3><FileText size={19}/> Your resume</h3><div className="switcher" aria-label="Resume input method">{['Upload file', 'Paste text'].map(label => <button key={label} type="button" aria-pressed={input === label} onClick={() => {setInput(label);setError('')}}>{label}</button>)}</div>
          {input === 'Upload file' ? <div className={'drop ' + (drag ? 'drag' : '')} onDragOver={e => {e.preventDefault();setDrag(true)}} onDragLeave={() => setDrag(false)} onDrop={e => {e.preventDefault();setDrag(false);choose(e.dataTransfer.files[0])}}>
            <UploadCloud size={27}/><strong>{file?.name || 'Drag and drop your resume'}</strong><span>PDF, DOCX or TXT · Up to 5 MB</span>
            <div className="actions"><button type="button" className="secondary" onClick={() => fileInput.current.click()}>{file ? 'Replace file' : 'Browse files'}</button>{file && <button type="button" className="secondary" onClick={() => setFile(null)}>Remove</button>}</div>
            <input ref={fileInput} hidden type="file" accept=".pdf,.docx,.txt" onChange={e => {choose(e.target.files[0]);e.target.value = ''}}/>
          </div> : <label>Resume text<textarea className="resume-input" value={text} onChange={e => setText(e.target.value)} maxLength={60000} placeholder="Paste your resume here."/></label>}
        </div><div><h3><Target size={19}/> Target job <small>Optional</small></h3><label>Target job title<input value={target} onChange={e => setTarget(e.target.value)} maxLength={150} placeholder="e.g. Product Designer"/></label>
          <label>Job description<textarea value={job} onChange={e => setJob(e.target.value)} maxLength={20000} placeholder="Paste a job description to see matched and missing terms."/></label><div className="counter"><button type="button" className="link-button" disabled={!job} onClick={() => setJob('')}>Clear text</button><span>{job.length.toLocaleString()} / 20,000</span></div></div>
        </div><div className="checker-bottom"><span><ShieldCheck size={17}/> Your resume is processed for this request.</span><button disabled={!!status} type="submit"><ScanLine size={17}/>Analyze My Resume</button></div>
      </form></section>}
    {(status || error) && <div className="feedback" role={error ? 'alert' : 'status'}>{error || status}</div>}
    {result && <section className="section panel dashboard" id="report" tabIndex={-1}><div className="dashboard-top"><div><span className="kicker">{source.example ? 'Example resume analysis' : 'Your resume analysis'}</span><h2>ATS report</h2></div><div className="actions"><button className="secondary" type="button" onClick={() => download('report')}><Download size={16}/>Report PDF</button><button type="button" onClick={studio}><Sparkles size={17}/>Improve My Resume — Free</button></div></div>
      <div className="score-row"><Ring score={result.score}/><div><h3>{result.rating}</h3><p>{result.note}</p><p>{result.applicable} applicable · {result.counts.pass || 0} passed · {result.counts.warning || 0} warnings · {result.counts.fail || 0} failed</p><p>{result.match === null ? 'General resume analysis' : 'Job description match · ' + result.match + '%'}</p></div></div>
      <div className="meters category-meters">{result.groups.map(group => <div key={group.name}><label>{group.name}<b>{group.score === null ? 'N/A' : group.score + '/100'}</b></label>{group.score !== null && <progress aria-label={group.name} max={100} value={group.score}/>}</div>)}</div>
      <div className="switcher report-tabs" aria-label="Report sections">{tabs.map(label => <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>)}</div>
      {tab === 'Overview' && <><h3>Prioritized recommendations</h3><p>{result.stats.words} words · {result.stats.lines} lines · {result.stats.pages ?? 'Unknown'} pages</p></>}
      {(tab === 'Skills and Keywords' || tab === 'Overview') && result.match !== null && <div className="keyword-grid">{['matched', 'missing'].map(key => <div key={key}><h3>{key === 'matched' ? 'Matched keywords' : 'Missing keywords'}</h3>{result.keywords[key].length ? result.keywords[key].map(item => <details key={item.term}><summary>{item.term}{item.approximate && ' (approximate)'} <small>{item.kind}</small></summary><p>{item.evidence || (key === 'missing' ? 'Add only if this reflects skills or experience you can demonstrate.' : 'Detected using a variation of this term.')}</p></details>) : <p>None detected.</p>}</div>)}</div>}
      <div className="check-list">{checks.map(item => <details key={item.id}><summary><span>{item.name}</span><small className={item.status}>{item.status.replaceAll('-', ' ')}</small></summary><p>{item.why}</p>{item.evidence && <blockquote>{item.evidence}</blockquote>}<p>{item.fix}</p><small>{item.priority} priority · {item.confidence}</small></details>)}</div>
      {tab === 'Overview' && <><details><summary>Extracted resume and sections</summary>{Object.entries(result.sections).map(([name, value]) => <details key={name}><summary>{name}</summary><pre>{value || 'Empty section'}</pre></details>)}<pre>{result.text}</pre></details><details><summary>Scoring and limitations</summary><p>Pass earns full credit, warning earns half credit, and fail earns zero. The category score averages applicable checks, then category weights are applied ({result.groups.map(item => item.name + ' ' + item.weight + '%').join(', ')}). Categories with no applicable checks are excluded.</p><ul>{result.limitations.map(item => <li key={item}>{item}</li>)}</ul></details></>}
    </section>}
    {showStudio && !account && <section id="studio" tabIndex={-1} className="section panel studio">
      <h2>Sign in to edit your resume</h2>
      <p>A free account unlocks template editing and resume downloads.</p>
      {accountLoading ? <p role="status">Checking your sign-in…</p> :
        <AccountForm onSuccess={() => {if (!builder && draft.trim()) getSuggestions();}}/>}
    </section>}
    {showStudio && account && <section id="studio" tabIndex={-1} className="section panel studio"><div className="dashboard-top"><div><span className="kicker">Rule-based editing</span>{isHome ? <h2>{builder ? 'Resume Builder' : 'Resume Improvement Studio'}</h2> : <h1>{builder ? 'Resume Builder' : 'Resume Improvement Studio'}</h1>}</div><button type="button" className="secondary" onClick={() => setBuilder(!builder)}>{builder ? 'Open text editor' : 'Open section builder'}</button></div>
      {builder && sampleLoaded && <div className="builder-sample-note">
        <p>Example resume loaded. Replace the sample details with your own, or start with a blank resume.</p>
        <button className="secondary" type="button" onClick={() => {
          setSampleLoaded(false);
          setBuilderSeed(value => value + 1);
          commit('');
        }}>Start blank</button>
      </div>}
      {builder ? <Builder key={builderSeed} draft={draft} commit={commit} template={template} setTemplate={setTemplate} download={download}/> : <>
        <div className="split"><div><h3>Original resume</h3><pre className="editor-original">{result?.text || 'Analyze a resume to see the original here, or start editing on the right.'}</pre></div>
          <label>Improved resume<textarea className="studio-editor" maxLength={60000} value={draft} onChange={e => commit(e.target.value)} placeholder="Type or paste your resume."/></label></div>
        <div className="actions"><button type="button" className="secondary" disabled={!history.index} onClick={() => step(-1)}>Undo</button><button type="button" className="secondary" disabled={history.index === history.items.length - 1} onClick={() => step(1)}>Redo</button><button type="button" className="secondary" onClick={() => commit(result?.text || '')}>Reset changes</button><button type="button" className="secondary" disabled={!draft.trim() || !!status} onClick={() => getSuggestions()}>Find suggestions</button></div>
        {!!activeSuggestions.length && <div className="suggestions"><h3>Review suggestions</h3><button type="button" className="secondary" disabled={!activeSuggestions.some(item => item.safe)} onClick={() => apply(activeSuggestions)}>Accept all safe suggestions</button>
          {activeSuggestions.map(item => <article key={item.id}><small>{item.safe ? 'Safe wording edit' : 'Needs your details'}</small><p>{item.reason}</p>{item.before && <p><del>{item.before}</del></p>}{item.after && <p><mark>{item.after}</mark></p>}<div className="actions">{item.safe && <button type="button" onClick={() => apply([item])}>Accept</button>}<button type="button" className="secondary" onClick={() => setRejected([...rejected, item.id])}>Reject</button></div></article>)}</div>}
        {result && draft !== result.text && <details><summary>Compare changes</summary><pre>{draft.split('\n').map((line, i) => <span key={i}>{result.text.split('\n').includes(line) ? line : <mark>{line}</mark>}{'\n'}</span>)}</pre></details>}
        <details><summary>Live resume preview</summary><Preview text={draft} template={template}/></details><DownloadButtons download={download}/>
      </>}
      {builder && <div className="template-ats">
        <h3><ScanLine size={20}/> Check this resume’s ATS score</h3>
        <p>Scan the PDF generated from your current resume and selected template.</p>
        {!source && <label>Job description (optional)<textarea value={job} maxLength={20000} onChange={event => setJob(event.target.value)} placeholder="Paste a job description to check keyword match."/></label>}
      </div>}
      <div className="actions recheck"><button type="button" disabled={!draft.trim() || !!status} onClick={builder ? checkTemplate : recheck}>{builder ? 'Check ATS score' : 'Recheck ATS score'}</button></div>
      {comparison?.template && builder && comparison.template === template && comparison.draft === draft && comparison.job === job &&
        <section className="comparison template-ats-result" id="template-check-result" tabIndex={-1} aria-label="Template ATS results">
          <div className="score-row"><Ring score={comparison.updated.score}/><div><h3>{comparison.updated.rating}</h3>
            <p>{templateById.get(template).name} · {comparison.updated.stats.pages} PDF page(s) · {comparison.updated.stats.words} words</p>
            <p>{comparison.updated.match === null ? 'General resume analysis' : 'Job description match · ' + comparison.updated.match + '%'}</p></div></div>
          <div className="meters category-meters">{comparison.updated.groups.map(group => <div key={group.name}><label>{group.name}<b>{group.score === null ? 'N/A' : group.score + '/100'}</b></label>{group.score !== null && <progress aria-label={group.name} value={group.score} max={100}/>}</div>)}</div>
          {!!comparison.updated.missing.length && <p>Missing job keywords · {comparison.updated.missing.join(', ')}. Add a term only if it reflects your experience.</p>}
          <details open><summary>Recommended fixes</summary>{comparison.updated.checks.filter(item => ['warning', 'fail'].includes(item.status)).map(item => <p key={item.id}><strong>{item.name}</strong> · {item.fix}</p>)}</details>
          <p>{comparison.updated.note}</p>
        </section>}
      {comparison && !comparison.template && !builder && <div className="comparison" role="status"><h3>{comparison.baseline ? comparison.baseline.score + ' → ' : ''}{comparison.updated.score} / 100</h3><p>Text comparison uses the same rules for both versions. Document formatting checks require a file upload.</p><ul>{comparison.updated.groups.map((group, index) => <li key={group.name}>{group.name} · {comparison.baseline ? (comparison.baseline.groups[index].score ?? 'N/A') + ' → ' : ''}{group.score ?? 'N/A'}</li>)}</ul>
        {comparison.baseline && <p>Resolved · {comparison.updated.checks.filter(item => item.status === 'pass' && comparison.baseline.checks.some(old => old.id === item.id && ['warning', 'fail'].includes(old.status))).map(item => item.name).join(', ') || 'None'}</p>}
        <details><summary>Remaining issues</summary>{comparison.updated.checks.filter(item => ['warning', 'fail'].includes(item.status)).map(item => <p key={item.id}>{item.name} · {item.fix}</p>)}</details></div>}
    </section>}
    {isHome && <><section className="section" id="method"><div className="section-heading"><span className="kicker">What we check</span><h2>See what’s working. Find what to fix.</h2></div><div className="tiles">{[[Fingerprint, 'ATS compatibility', 'Check readable text, recognizable headings and document layout signals.'], [Activity, 'Content and impact', 'Find vague bullet points and places to add verified outcomes.'], [Target, 'Job alignment', 'Compare the skills and terminology in your resume with the job you want.']].map(([Icon, title, copy]) => <article className="panel tile" key={title}><Icon size={23}/><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
      <section className="section"><div className="section-heading"><span className="kicker">How it works</span><h2>From first check to finished resume</h2></div><div className="tiles">{[['Upload or paste', 'Use the resume you already have. Add a target description if you have one.'], ['Review your report', 'See category scores, matched terms and the issues that need attention.'], ['Edit and download', 'Review suggested edits, recheck your score and export your resume.']].map(([title, copy]) => <article className="panel tile" key={title}><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
      <section className="section panel promo"><div><span className="kicker">Resume Improvement Studio</span><h2>Keep your experience. Make it clearer.</h2><p>Edit side by side, review each suggestion and compare your score before and after. The checker, full report, builder and downloads are all free.</p><a className="button secondary" href="/resume-improver/">Explore the studio</a></div><article><small>Safe wording edit</small><p><del>Created weekly reports in order to track service reliability.</del></p><p><mark>Created weekly reports to track service reliability.</mark></p></article></section>
      <section className="section privacy"><ShieldCheck size={30}/><div><h2>Private by design</h2><p>You can run a basic ATS check as a guest. Resume processing stays separate from your account and download history.</p><a href="/privacy/">Read the privacy policy</a></div></section>
      <section id="faq" className="section"><div className="section-heading"><span className="kicker">FAQ</span><h2>Frequently asked questions</h2></div><FAQ/></section>
      <section className="section privacy"><FileText size={30}/><div><h2>Resume guides</h2><p>Check your resume format, find relevant job keywords, or write your first resume with examples you can adapt.</p><a href="/resume-guides/">Explore resume guides</a></div></section>
      <section className="section final-cta"><h2>See how your resume reads.</h2><a href="#checker" className="button">Check My Resume — Free <ArrowRight size={17}/></a></section></>}
  </main><Footer/>{showStudio && account && <div className="print-preview"><Preview text={draft} template={template}/></div>}</>;
}


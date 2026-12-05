'use client';

import {useEffect, useRef, useState} from 'react';
import {FileText, Search, X} from 'lucide-react';
import {Footer, Header} from '../product';
import Preview, {ColorSwatches, templateById, templateFamilies} from '../resume-preview';

import {sampleFor} from '../resume-samples';
import {accountLink, useAccount} from '../account-client';

const categories = ['All templates', 'ATS Resume', 'Simple', 'Modern', 'Executive'];
const builderLink = id => '/resume-builder/?template=' + encodeURIComponent(id);

export default function Gallery() {
  const {account, loading} = useAccount();
  const useTemplateLink = id => account || loading ? builderLink(id) : accountLink(builderLink(id));
  const [category, setCategory] = useState(categories[0]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  const [colors, setColors] = useState({});
  const search = query.trim().toLowerCase();
  const results = [...templateFamilies.values()].flatMap(variants => {
    const base = variants[0];
    if (category === 'ATS Resume' && !base.ats) return [];
    if (!categories.slice(0, 2).includes(category) && base.category !== category) return [];
    const matched = variants.find(item => (item.name + ' ' + item.category).toLowerCase().includes(search));
    if (!matched) return [];
    return [{base, variants, active: templateById.get(colors[base.id]) || matched}];
  });

  function selectColor(family, id) {
    setColors(current => ({...current, [family]: id}));
  }

  useEffect(() => {
    if (selected && !dialog.current.open) dialog.current.showModal();
  }, [selected]);

  return <><Header/><main className="frame template-gallery">
    <section className="gallery-intro">
      <span className="kicker">TalentFreelancer ATS</span>
      <h1>ATS Resume Templates</h1>
      <p>Choose a single-column layout and try its colors. The ATS Resume tab features 10 new designs you can edit and download as PDF or DOCX.</p>
    </section>
    <div className="gallery-controls">
      <div className="gallery-filters" aria-label="Template categories">
        {categories.map(item => <button key={item} type="button" aria-pressed={item === category} className="secondary" onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      <label className="gallery-search"><Search size={17} aria-hidden="true"/><input type="search" aria-label="Search templates" placeholder="Search templates" value={query} onChange={event => setQuery(event.target.value)}/></label>
    </div>
    <p className="gallery-count" role="status">{results.length} {results.length === 1 ? 'template' : 'templates'}</p>
    <div className="template-grid">{results.map(({base, variants, active}) => <article className="template-card panel" key={base.id}>
      <button className="template-thumb" type="button" aria-label={'Preview ' + active.name} onClick={() => setSelected(active)}>
        <div aria-hidden="true"><Preview text={sampleFor(active)} template={active.id}/></div>
      </button>
      <div className="template-card-info">
        <div className="template-category"><span>{variants.length} colors</span><small>PDF · DOCX</small></div>
        <h2>{base.name}</h2>
        <p>{base.category} · Single column</p>
        <ColorSwatches variants={variants} selected={active.id} label={base.name + ' colors'} onSelect={id => selectColor(base.id, id)}/>
        <a className="button" href={useTemplateLink(active.id)}><FileText size={16}/>Use template</a>
      </div>
    </article>)}</div>
    {!results.length && <p className="gallery-empty">No templates match your search.</p>}
    <dialog className="template-dialog" ref={dialog} onClose={() => setSelected(null)} aria-labelledby="template-preview-title">
      {selected && <><div className="template-dialog-head">
        <h2 id="template-preview-title">{selected.name}</h2>
        <button type="button" className="secondary" onClick={() => dialog.current.close()} aria-label="Close preview"><X size={20}/></button>
      </div><Preview text={sampleFor(selected)} template={selected.id}/>
        <ColorSwatches variants={templateFamilies.get(selected.family)} selected={selected.id} label="Preview colors"
          onSelect={id => {selectColor(selected.family, id);setSelected(templateById.get(id));}}/>
        <a href={useTemplateLink(selected.id)} className="button">Use template</a></>}
    </dialog>
  </main><Footer/></>;
}

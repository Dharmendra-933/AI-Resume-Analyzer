import catalog from '../../backend/template_catalog.json';

export const templates = catalog;
export const templateById = new Map(templates.map(item => [item.id, item]));
export const templateFamilies = Map.groupBy(templates, item => item.family);

export function ColorSwatches({variants, selected, onSelect, label}) {
  return <div className="color-swatches" role="group" aria-label={label}>
    {variants.map(item => {
      const color = item.name.split(' · ')[1] || 'Original';
      return <button key={item.id} type="button" className="color-swatch" style={{'--swatch': item.accent}}
        aria-label={color} title={color} aria-pressed={item.id === selected} onClick={() => onSelect(item.id)}/>;
    })}
  </div>;
}
export const sectionNames = ['Personal Information', 'Summary', 'Experience', 'Education', 'Skills', 'Certifications', 'Projects', 'Achievements', 'Additional Information'];
const aliases = new Map([['professional summary', 'Summary'], ['work experience', 'Experience'], ['technical skills', 'Skills']]);
const headings = new Map(sectionNames.map(name => [name.toLowerCase(), name]));
export const sectionName = line => {
  const key = line.trim().replace(/:$/, '').toLowerCase();
  return headings.get(key) || aliases.get(key);
};

export default function Preview({text, template}) {
  const design = templateById.get(template) || templates[0];
  const style = {
    '--ink': design.accent, '--title-size': design.title,
    '--paper-font-size': design.size, '--paper-space': design.space,
    '--paper-margin': design.margin + 'in',
  };
  const lines = text.trim() ? text.trim().split('\n') : [];
  const firstSection = lines.findIndex(line => sectionName(line));
  const boundary = firstSection === -1 ? 1 + lines.slice(1, 3).filter(line => /@|https?:|(?:\d[\s().-]*){7}/i.test(line)).length : firstSection;
  const [name, ...header] = lines.slice(0, boundary).filter(line => line.trim());
  const body = lines.slice(boundary);
  return <div className="resume-paper" data-font={design.font} data-header={design.header}
    data-section={design.section} data-center={design.center} style={style}>
    {lines.length ? <>
      {name && <div className="resume-heading">
        <h3>{name}</h3>
        {header.map((line, index) => <p className={/@|https?:|(?:\d[\s().-]*){7}/i.test(line) ? 'resume-contact' : 'resume-role'} key={index}>{line}</p>)}
      </div>}
      <div className="resume-body">{body.map((line, index) => {
        const heading = sectionName(line);
        if (heading) return <h4 key={index}>{heading}</h4>;
        if (!line.trim()) return null;
        if (/^\s*[•*-]\s+/.test(line)) return <p className="resume-bullet" key={index}><span aria-hidden="true">•</span>{line.replace(/^\s*[•*-]\s+/, '')}</p>;
        if (body[index + 1] && /^\s*[•*-]\s+/.test(body[index + 1])) {
          const metadata = line.match(/^(.+?)\s+\|\s+((?:19|20)\d{2}.*)$/);
          return <p className="resume-entry" key={index}>{metadata ? <>
            <span>{metadata[1]}</span>{' '}<span className="resume-dates">{metadata[2]}</span>
          </> : line}</p>;
        }
        return <p key={index}>{line}</p>;
      })}</div>
    </> : <p>Your resume preview will appear here.</p>}
  </div>;
}

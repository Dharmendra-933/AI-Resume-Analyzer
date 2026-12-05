'use client';

import {useState} from 'react';

const groups = [
  {
    title: 'Before you export',
    items: [
      'My email and phone number are correct, and my portfolio links open.',
      'My headings make it easy to find experience, education, and skills.',
      'My bullets describe what I did and include outcomes I can explain.',
    ],
  },
  {
    title: 'Before you apply',
    items: [
      'My resume shows evidence for the job requirements I meet.',
      'My file uses the format requested in the job application.',
      'I copied the exported text into a plain-text editor and checked that it reads in order.',
    ],
  },
];
const total = groups.reduce((count, group) => count + group.items.length, 0);

export default function Checklist() {
  const [checked, setChecked] = useState({});
  const count = Object.values(checked).filter(Boolean).length;

  return <div className="resume-checklist">
    <p role="status">{count} of {total} checks complete</p>
    {groups.map(group => <fieldset className="panel" key={group.title}>
      <legend>{group.title}</legend>
      {group.items.map(item => <label key={item}>
        <input type="checkbox" checked={Boolean(checked[item])}
          onChange={event => {
            const isChecked = event.target.checked;
            setChecked(previous => ({...previous, [item]: isChecked}));
          }}/>
        <span>{item}</span>
      </label>)}
    </fieldset>)}
    <button type="button" className="secondary" disabled={count === 0} onClick={() => setChecked({})}>
      Reset checklist
    </button>
  </div>;
}

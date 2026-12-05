import {Footer, Header} from '../product';
import {checklistPath, guides, guidesPath} from './guides';

const title = 'Resume Guides | TalentFreelancer ATS';
const description = 'Learn to format an ATS-friendly resume, tailor it to a job description, and write your first resume.';

export const metadata = {
  title,
  description,
  alternates: {canonical: guidesPath},
  openGraph: {title, description, url: guidesPath, siteName: 'TalentFreelancer ATS', type: 'website'},
  twitter: {card: 'summary', title, description},
};

export default function ResumeGuides() {
  return <div className="content-page"><Header/><main className="frame">
    <h1>Resume Guides</h1>
    <p>{description}</p>
    <ul className="guide-list">
      <li className="panel">
        <h2><a href={checklistPath}>Resume Checklist Before Applying</a></h2>
        <p>Review six details in your resume and exported file before you apply.</p>
      </li>
      {guides.map(guide => <li key={guide.slug} className="panel">
        <h2><a href={guidesPath + guide.slug + '/'}>{guide.title}</a></h2>
        <p>{guide.description}</p>
      </li>)}
    </ul>
  </main><Footer/></div>;
}

import {Footer, Header} from '../../product';
import {checklistPath, guidesPath} from '../guides';
import Checklist from './checklist';

const title = 'Resume Checklist Before Applying | TalentFreelancer ATS';
const description = 'Review your contact details, resume bullets, job keywords, and file format with an interactive six-point checklist.';

export const metadata = {
  title,
  description,
  alternates: {canonical: checklistPath},
  openGraph: {title, description, url: checklistPath, type: 'website', siteName: 'TalentFreelancer ATS'},
  twitter: {card: 'summary', title, description},
};

export default function ResumeChecklist() {
  return <div className="content-page"><Header/><main className="frame">
    <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href={guidesPath}>Resume Guides</a></nav>
    <section className="resume-guide">
      <h1>Resume Checklist Before Applying</h1>
      <p>{description}</p>
      <Checklist/>
      <a className="button" href="/ats-checker/">Run a free ATS check</a>
    </section>
  </main><Footer/></div>;
}

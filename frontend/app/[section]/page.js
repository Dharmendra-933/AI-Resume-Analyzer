import {notFound} from 'next/navigation';
import Product, {FAQ, Footer, Header} from '../product';

const pages = {
  'ats-checker': ['ATS Resume Checker', 'Check your resume’s structure, readability and content for free.', 'checker'],
  'resume-improver': ['Resume Improver', 'Improve your resume with rule-based suggestions and score comparisons.', 'improver'],
  'resume-builder': ['Resume Builder', 'Build a single-column resume and export it as PDF, DOCX or TXT.', 'builder'],
  'how-it-works': ['How It Works', 'Learn how TalentFreelancer ATS extracts text, scores checks and measures job keyword overlap.'],
  about: ['About', 'TalentFreelancer ATS provides free guest resume analysis and free member editing and exports.'],
  privacy: ['Privacy Policy', 'Learn how TalentFreelancer ATS handles resume files and other request data.'],
  terms: ['Terms of Use', 'Understand the scope of TalentFreelancer ATS analysis, suggestions and exports.'],
  contact: ['Contact', 'Visit the TalentFreelancer parent website for contact information.'],
  faq: ['Frequently Asked Questions', 'Find answers about resume uploads, scoring, privacy and downloads.'],
};

const content = {
  'how-it-works': ['Upload a PDF, DOCX or TXT document, or paste your resume. Optionally add the job description to compare recognized skills and terms.', 'The report shows rule-based checks, scores and document signals. Passing checks earn full credit, warnings earn half credit, and failed checks earn zero. Inapplicable checks are excluded.', 'Use the studio to review wording suggestions, keep the facts in your resume accurate and recheck your edits.'],
  about: ['TalentFreelancer ATS is a free resume checker, improvement studio and builder from TalentFreelancer.', 'The scoring engine uses documented rules for readability, content, skills, formatting and professional impact.'],
  privacy: ['The API processes your resume and optional job description to create the analysis or export you requested. Resume contents are processed for the request and are not saved to an account. The service stores account names, email addresses, password hashes, and template download events. Administrators can view signup names, email addresses, and dates.', 'Your resume edits and reports are held in the current browser view. If you use the application tracker, its entries are stored in this browser. Downloads are saved to the location you choose. The API uses in-memory rate limiting by client IP and sends no-store cache directives.', 'Hosting infrastructure may maintain access logs. The production operator should verify logging, request buffering and retention settings before launch.'],
  terms: ['Use resumes and job descriptions you have permission to process. Review all suggestions and verify the facts in your exported resume before sharing it.', 'TalentFreelancer ATS provides an independent compatibility estimate. It is not an official employer ATS score and does not guarantee interviews or employment.'],
  contact: ['For contact information, visit the TalentFreelancer parent website.'],
};

export function generateStaticParams() {
  return Object.keys(pages).map(section => ({section}));
}

export async function generateMetadata({params}) {
  const {section} = await params;
  if (!Object.hasOwn(pages, section)) return {};
  const [name, description] = pages[section];
  const title = name + ' | TalentFreelancer ATS';
  const url = '/' + section + '/';
  return {title, description, alternates: {canonical: url},
          openGraph: {title, description, url}, twitter: {card: 'summary', title, description}};
}

export default async function Section({params}) {
  const {section} = await params;
  if (!Object.hasOwn(pages, section)) notFound();
  const [title, , mode] = pages[section];
  if (mode) return <Product mode={mode}/>;
  return <div className="content-page"><Header/><main className="frame">
    <h1>{title}</h1>
    {section === 'faq' ? <FAQ/> : content[section].map(paragraph => <p key={paragraph}>{paragraph}</p>)}
    {section === 'contact' ? <a href="https://talentfreelancer.com">Visit TalentFreelancer</a> : <a className="button" href="/#checker">Check My Resume</a>}
  </main><Footer/></div>;
}

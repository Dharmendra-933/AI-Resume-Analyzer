import './style.css';
import {AccountProvider} from './account-client';

const title = 'Free ATS Resume Checker & Resume Improver | TalentFreelancer';
const description = 'Check your resume’s ATS compatibility, find missing keywords, fix resume mistakes and improve your resume for free with TalentFreelancer ATS.';

export const metadata = {
  metadataBase: new URL('https://ats.talentfreelancer.com'),
  title, description, alternates: {canonical: '/'},
  openGraph: {siteName: 'TalentFreelancer ATS', title, description, type: 'website', url: '/'},
  twitter: {card: 'summary', title, description},
};

export default function Layout({children}) {
  return <html lang="en"><body><AccountProvider>{children}</AccountProvider></body></html>;
}

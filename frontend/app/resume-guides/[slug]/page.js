import {notFound} from 'next/navigation';
import {Footer, Header} from '../../product';
import {checklistPath, guides, guidesPath} from '../guides';

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map(({slug}) => ({slug}));
}

export async function generateMetadata({params}) {
  const {slug} = await params;
  const guide = guides.find(item => item.slug === slug);
  if (!guide) notFound();
  const title = guide.title + ' | TalentFreelancer ATS';
  const {description} = guide;
  const url = guidesPath + slug + '/';
  return {
    title,
    description,
    alternates: {canonical: url},
    openGraph: {type: 'article', title, description, url, siteName: 'TalentFreelancer ATS'},
    twitter: {card: 'summary', title, description},
  };
}

export default async function ResumeGuide({params}) {
  const {slug} = await params;
  const guide = guides.find(item => item.slug === slug);
  if (!guide) notFound();

  return <div className="content-page"><Header/><main className="frame">
    <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href={guidesPath}>Resume Guides</a></nav>
    <article className="resume-guide">
      <h1>{guide.title}</h1>
      <p>{guide.description}</p>
      {guide.sections.map(section => <section key={section.title}>
        <h2>{section.title}</h2>
        <p>{section.body}</p>
      </section>)}
      <a className="button" href={guide.link.href}>{guide.link.label}</a>
    </article>
    <nav className="related-guides" aria-labelledby="related-guides">
      <h2 id="related-guides">Related resume guides</h2>
      <ul><li><a href={checklistPath}>Resume Checklist Before Applying</a></li>{guides.filter(item => item.slug !== slug).map(item =>
        <li key={item.slug}><a href={guidesPath + item.slug + '/'}>{item.title}</a></li>
      )}</ul>
    </nav>
  </main><Footer/></div>;
}

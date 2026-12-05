import {checklistPath, guides, guidesPath} from './resume-guides/guides';

export const dynamic = 'force-static';
export default function sitemap() {
  const paths = ['/', '/ats-checker/', '/resume-improver/', '/resume-builder/', '/resume-templates/', '/tools/', '/how-it-works/', '/about/', '/privacy/', '/terms/', '/contact/', '/faq/', guidesPath, checklistPath];
  paths.push(...guides.map(({slug}) => guidesPath + slug + '/'));
  return paths.map(path => ({url: 'https://ats.talentfreelancer.com' + path}));
}

export const dynamic = 'force-static';
export default function robots() {
  return {rules: {userAgent: '*', allow: '/', disallow: ['/api/', '/admin/', '/account/']}, sitemap: 'https://ats.talentfreelancer.com/sitemap.xml'};
}

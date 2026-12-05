import Product from './product';

export default function Home() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'TalentFreelancer ATS',
    url: 'https://ats.talentfreelancer.com/',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any',
    offers: {'@type': 'Offer', price: 0, priceCurrency: 'USD'},
  };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema)}}/><Product/></>;
}

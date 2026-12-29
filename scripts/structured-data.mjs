// Facts about each page for search engines and AI tools, in the schema.org format.
// Everything here is also visible on the page.
const text = (html) =>
  html
    .replace(/<svg.*?<\/svg>/gs, '')
    .replace(/<[^>]+>/g, '')
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
    .trim();

export const structuredData = ({ name, page, pages, products, site, html }) => {
  const address = site.url + page.path;
  const company = { '@id': `${site.url}/#company` };
  const graph = [
    {
      '@type': 'WebPage',
      '@id': address,
      url: address,
      name: page.title,
      description: page.description,
      inLanguage: 'en',
      isPartOf: { '@id': `${site.url}/#website` },
      about: company,
    },
  ];
  if (name === 'home' || name === 'about')
    graph.push(
      {
        '@type': 'Organization',
        ...company,
        name: site.name,
        alternateName: 'Vora',
        url: `${site.url}/`,
        email: site.email,
        telephone: site.phone,
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'sales',
          telephone: site.phone,
          email: site.email,
          url: `${site.url}/book-a-call`,
        },
        areaServed: [{ '@type': 'Country', name: 'Kenya' }, 'Worldwide'],
        address: { '@type': 'PostalAddress', addressLocality: 'Nairobi', addressCountry: 'KE' },
        logo: `${site.url}/apple-touch-icon.png`,
        description: site.summary,
        disambiguatingDescription: 'Software and web studio: websites, ERP, POS and integrations',
        knowsAbout: Object.entries(pages)
          .filter(([key]) => key.startsWith('service-'))
          .map(([, service]) => service.title),
        ...(site.profiles.length && { sameAs: site.profiles }),
      },
      {
        '@type': 'WebSite',
        '@id': `${site.url}/#website`,
        url: `${site.url}/`,
        name: site.name,
        publisher: company,
      },
    );
  if (name.startsWith('service-'))
    graph.push({
      '@type': 'Service',
      name: page.title,
      description: page.description,
      url: address,
      areaServed: [{ '@type': 'Country', name: 'Kenya' }, 'Worldwide'],
      provider: { '@type': 'Organization', ...company, name: site.name, url: `${site.url}/` },
    });
  const parent = page.path.match(/^\/(services|work|products)\//)?.[1];
  if (parent)
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [pages.home, pages[parent], page].map((step, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: [
          'Home',
          { work: 'Work', services: 'Services', products: 'Products' }[parent],
          page.title,
        ][i],
        item: site.url + step.path,
      })),
    });
  const client = parent === 'work' && html.match(/<a class="b" href="(https:[^"]+)"/)?.[1];
  if (client)
    graph.push({
      '@type': 'CreativeWork',
      name: page.title,
      abstract: page.description,
      url: address,
      creator: { '@type': 'Organization', ...company, name: site.name, url: `${site.url}/` },
      about: { '@type': 'WebSite', name: page.title.split(':')[0], url: client },
    });
  if (name === 'products')
    graph.push({
      '@type': 'ItemList',
      itemListElement: products.map((product, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'WebApplication',
          name: product.name,
          description: product.line,
          url: product.url,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Any',
          creator: { '@type': 'Organization', ...company, name: site.name, url: `${site.url}/` },
        },
      })),
    });
  const questions = [
    ...html.matchAll(/<details[^>]*>\s*<summary[^>]*>(.*?)<\/summary>\s*<p[^>]*>(.*?)<\/p>/gs),
  ];
  if (questions.length)
    graph.push({
      '@type': 'FAQPage',
      mainEntity: questions.map(([, question, answer]) => ({
        '@type': 'Question',
        name: text(question),
        acceptedAnswer: { '@type': 'Answer', text: text(answer) },
      })),
    });
  // One block for each fact: some AI checkers skip facts that are grouped in one "@graph".
  return graph
    .map((fact) => {
      const json = JSON.stringify({ '@context': 'https://schema.org', ...fact });
      return `<script type="application/ld+json">${json.replaceAll('<', '\\u003c')}</script>`;
    })
    .join('\n    ');
};

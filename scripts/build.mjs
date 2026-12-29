// Joins src/ into one static file per page in dist/.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { transform } from 'esbuild';
import { structuredData } from './structured-data.mjs';

const read = (path) => readFile(path, 'utf8');
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

const [pages, products, site, layout, header, footer, rawCss, rawJs, worker] = await Promise.all([
  read('src/pages.json').then(JSON.parse),
  read('src/products.json').then(JSON.parse),
  read('src/site.config.json').then(JSON.parse),
  read('src/layout.html'),
  read('src/partials/header.html'),
  read('src/partials/footer.html'),
  read('src/styles/site.css'),
  read('src/scripts/site.js'),
  read('src/scripts/sw.js'),
]);
// Tests set this to check analytics without changing the config.
site.googleAnalyticsId = process.env.GA_ID ?? site.googleAnalyticsId;

const paths = Object.fromEntries(Object.entries(pages).map(([name, page]) => [name, page.path]));
const { code: css } = await transform(rawCss, { loader: 'css', minify: true });
const { code: js } = await transform(rawJs.replace('__PAGES__', JSON.stringify(paths)), {
  minify: true,
  target: 'es2022',
});
const cssFile = `assets/site.${hash(css)}.css`;
const jsFile = `assets/site.${hash(js)}.js`;

// Phones get the 640 px copy of a picture when there is one.
const images = new Set(await readdir('public/img'));
const small = (html) =>
  html.replace(/<img\b[^>]*src="\/img\/([^"]+)\.webp"[^>]*>/g, (tag, file) => {
    if (!images.has(`${file}-640.webp`)) return tag;
    const width = tag.match(/width="(\d+)"/)[1];
    const thumbnail = /class="p[ab]1"|class=""/.test(tag);
    const sizes =
      tag.match(/data-sizes="([^"]+)"/)?.[1] ??
      (thumbnail ? '320px' : '(max-width: 760px) 150vw, 50vw');
    const set = `/img/${file}-640.webp 640w, /img/${file}.webp ${width}w`;
    const lazy = tag.includes('loading=') || !thumbnail ? '' : ' loading="lazy"';
    return tag
      .replace(/\s*data-sizes="[^"]+"/, '')
      .replace('<img', `<img srcset="${set}" sizes="${sizes}"${lazy}`);
  });

// The phone number is written once, in src/site.config.json.
const digits = site.phone.replace(/\D/g, '');
const numbers = {
  phone: site.phone,
  tel: `tel:+${digits}`,
  whatsapp: `https://wa.me/${digits}`,
};
const withNumbers = (html) =>
  html.replace(/\{\{(phone|tel|whatsapp)\}\}/g, (_, key) => numbers[key]);

// One block for each entry in src/products.json: a picture, the name and what it does. It opens the
// product's own page, src/pages/product-<id>.html.
const block = ({ id, name, line, picture }) => `<a class="pd" id="${id}" href="/products/${id}">
  <span class="pdi">
    <picture>
      <source media="(max-width: 760px)" srcset="/img/${picture}-phone.webp" />
      <img src="/img/${picture}.webp" width="2060" height="1287" alt="The ${escape(name)} website" />
    </picture>
  </span>
  <span class="pdt">
    <h2>${escape(name)}</h2>
    <span class="pdl">${escape(line)}</span>
  </span>
</a>`;
const withProducts = (html) =>
  html.replace(/<!-- products:.*?-->/s, products.map(block).join('\n'));

const productLinks =
  products.map((p) => `<a href="/products/${p.id}">${escape(p.name)}</a>`).join('') +
  '<a href="/products">All products</a>';

const out = {};
for (const [name, page] of Object.entries(pages)) {
  const html = withProducts(await read(`src/pages/${name}.html`));
  if (!html.includes(`data-page="${name}"`))
    throw new Error(`${name}.html must contain data-page="${name}"`);
  const address = site.url + page.path;
  const open = page.index !== false;
  const values = {
    title: escape(name === 'home' ? page.title : `${page.title} | Vora International`),
    description: escape(page.description),
    address,
    url: site.url,
    robots: [
      open
        ? `<link rel="canonical" href="${address}" />`
        : '<meta name="robots" content="noindex" />',
      site.searchConsoleToken &&
        `<meta name="google-site-verification" content="${escape(site.searchConsoleToken)}" />`,
    ]
      .filter(Boolean)
      .join('\n    '),
    ga: escape(site.googleAnalyticsId),
    data: open ? structuredData({ name, page, pages, products, site, html }) : '',
    // The first page carries its styles, so it shows without waiting for a second file.
    styles:
      name === 'home' ? `<style>${css}</style>` : `<link rel="stylesheet" href="/${cssFile}" />`,
    early:
      name === 'home'
        ? ['paper-folder', 'paper-note']
            .map((file) => `<link rel="preload" href="/img/${file}.webp" as="image" />`)
            .join('\n    ')
        : '',
    js: `/${jsFile}`,
    header: withNumbers(header),
    footer: withNumbers(footer).replace('{{products}}', productLinks),
    page: withNumbers(small(html)),
  };
  const file = page.path === '/' ? 'index.html' : `${page.path.slice(1)}.html`;
  out[file] = layout.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
}

// Stop the build when a link or picture points at nothing, or two pages share a title.
const known = new Set(Object.values(paths));
const problems = [];
for (const [file, html] of Object.entries(out)) {
  for (const [, link] of html.matchAll(/<a\b[^>]*href="(\/[^"#?]*)/g))
    if (!known.has(link)) problems.push(`${file}: link to missing page ${link}`);
  for (const [, image] of html.matchAll(/src(?:set)?="\/img\/([^" ]+)"/g))
    if (!images.has(image)) problems.push(`${file}: missing picture ${image}`);
}
for (const key of ['title', 'description', 'path']) {
  const all = Object.values(pages).map((page) => page[key]);
  for (const text of new Set(all.filter((text, i) => all.indexOf(text) !== i)))
    problems.push(`two pages share the ${key} "${text}"`);
}
if (problems.length) throw new Error([...new Set(problems)].join('\n'));

const listed = Object.values(pages).filter((page) => page.index !== false);
out['sitemap.xml'] =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed
    .map((page) => `  <url><loc>${site.url}${page.path}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
out['robots.txt'] = `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`;
const group = (title, test) =>
  `## ${title}\n\n${listed
    .filter((page) => test(page.path))
    .map((page) => `- [${page.title}](${site.url}${page.path}): ${page.description}`)
    .join('\n')}\n`;
out['llms.txt'] = [
  `# ${site.name}\n\n> ${site.summary}\n\nContact: ${site.email}, phone and WhatsApp ${site.phone}\n\nBased in Nairobi, Kenya. Works online with clients anywhere.\n`,
  group('Services', (path) => path.startsWith('/services')),
  group('Work', (path) => path.startsWith('/work')),
  `## Products\n\n${products.map((p) => `- [${p.name}](${p.url}): ${p.line}`).join('\n')}\n`,
  group('More', (path) => !/^\/(services|work)/.test(path)),
].join('\n');

const addresses = Object.values(paths).sort();
const shell = ['/', `/${cssFile}`, `/${jsFile}`, '/fonts/Geist-Latin.woff2', '/favicon.svg'];
out[cssFile] = css;
out[jsFile] = js;
out['sw.js'] = worker
  .replace('__VERSION__', hash(Object.values(out).join('')))
  .replace('__SHELL__', JSON.stringify(shell))
  .replace('__PAGES__', JSON.stringify(addresses));

await rm('dist', { recursive: true, force: true });
await cp('public', 'dist', { recursive: true });
for (const [file, text] of Object.entries(out)) {
  await mkdir(dirname(`dist/${file}`), { recursive: true });
  await writeFile(`dist/${file}`, text);
}
console.log(`Built ${Object.keys(pages).length} pages, ${images.size} pictures → dist/`);

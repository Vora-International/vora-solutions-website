// Joins src/ into one static site in dist/. No dependencies.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';

const read = (path) => readFile(path, 'utf8');
const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);

const pageFiles = (await readdir('src/pages')).filter((f) => f.endsWith('.html')).sort();
const [layout, header, footer, css, js, worker] = await Promise.all(
  [
    'src/layout.html',
    'src/partials/header.html',
    'src/partials/footer.html',
    'src/styles/site.css',
    'src/scripts/site.js',
    'src/scripts/sw.js',
  ].map(read),
);

const names = new Set(pageFiles.map((f) => f.replace('.html', '')));
const pages = [];
for (const file of pageFiles) {
  const name = file.replace('.html', '');
  const html = await read(`src/pages/${file}`);
  const mark = `data-page="${name}"`;
  if (!html.includes(mark)) throw new Error(`${file} must contain ${mark}`);
  pages.push(html.replace(mark, `id="${name}" ${mark}`));
}

const cssFile = `assets/site.${hash(css)}.css`;
const jsFile = `assets/site.${hash(js)}.js`;
const fill = (values) => layout.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
const shared = {
  css: `/${cssFile}`,
  js: `/${jsFile}`,
  header,
  footer,
  pages: pages.join('\n'),
};
const index = fill({ ...shared, start: 'home', robots: '' });
const missing = fill({
  ...shared,
  start: 'not-found',
  robots: '<base href="/" />\n    <meta name="robots" content="noindex" />',
})
  .replace('class="page on"', 'class="page"')
  .replace('class="page" id="not-found"', 'class="page on" id="not-found"');

// Stop the build when a link or picture points at nothing.
const images = new Set(await readdir('public/img'));
const problems = [
  ...[...index.matchAll(/href="#([^"]*)"/g)]
    .filter(([, id]) => id !== 'main' && !names.has(id))
    .map(([, id]) => `link to missing page #${id}`),
  ...[...index.matchAll(/src="img\/([^"]+)"/g)]
    .filter(([, file]) => !images.has(file))
    .map(([, file]) => `missing picture ${file}`),
];
if (problems.length) throw new Error([...new Set(problems)].join('\n'));

await rm('dist', { recursive: true, force: true });
await mkdir('dist/assets', { recursive: true });
await cp('public', 'dist', { recursive: true });
const shell = ['/', shared.css, shared.js, '/fonts/Geist-Variable.woff2', '/favicon.svg'];
await Promise.all([
  writeFile('dist/index.html', index),
  writeFile('dist/404.html', missing),
  writeFile(`dist/${cssFile}`, css),
  writeFile(`dist/${jsFile}`, js),
  writeFile(
    'dist/sw.js',
    worker
      .replace('__VERSION__', hash(index + css + js))
      .replace('__SHELL__', JSON.stringify(shell))
      .replace('__IMAGES__', JSON.stringify([...images].sort().map((f) => `/img/${f}`))),
  ),
]);
console.log(`Built ${pages.length} pages, ${images.size} pictures → dist/`);

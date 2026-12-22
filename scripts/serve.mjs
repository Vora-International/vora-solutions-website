// Serves dist/ with the same headers and 404 page as production.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
};
const rules = JSON.parse(await readFile('vercel.json', 'utf8')).headers;
const port = Number(process.env.PORT) || 4173;

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  let path = '/404.html';
  try {
    path = normalize(decodeURIComponent(url.pathname));
  } catch {
    // A broken address gets the 404 page.
  }
  if (path === '/') path = '/index.html';
  let status = 200;
  let body = await readFile(join('dist', path)).catch(() => null);
  if (!body && !extname(path)) {
    path += '.html';
    body = await readFile(join('dist', path)).catch(() => null);
  }
  if (!body) {
    status = 404;
    path = '/404.html';
    body = await readFile('dist/404.html');
  }
  for (const rule of rules)
    if (new RegExp(`^${rule.source}$`).test(url.pathname))
      for (const { key, value } of rule.headers) response.setHeader(key, value);
  const type = types[extname(path)] || 'application/octet-stream';
  response.setHeader('Content-Type', type);
  if (/text|xml|json|svg/.test(type) && /gzip/.test(request.headers['accept-encoding'])) {
    body = gzipSync(body);
    response.setHeader('Content-Encoding', 'gzip');
  }
  response.writeHead(status).end(body);
}).listen(port, () => console.log(`http://localhost:${port}`));

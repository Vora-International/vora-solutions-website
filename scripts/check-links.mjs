// Opens every outside link once and reports the ones that fail.
import { readFile, readdir } from 'node:fs/promises';

const files = (await readdir('dist', { recursive: true })).filter((f) => f.endsWith('.html'));
const html = (await Promise.all(files.map((f) => readFile(`dist/${f}`, 'utf8')))).join('\n');
const urls = [
  ...new Set([...html.matchAll(/<a\b[^>]*href="(https:[^"]+)"/g)].map((m) => m[1])),
].sort();
let failed = 0;
for (const url of urls) {
  let result;
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; VoraLinkCheck/1.0)' },
      signal: AbortSignal.timeout(20000),
    });
    result = response.status;
    // These codes mean the site is up but turns robots away. People can still open it.
    if (!response.ok && ![400, 403, 429, 999].includes(response.status)) failed++;
  } catch (error) {
    result = error.cause?.code || error.name;
    failed++;
  }
  console.log(String(result).padEnd(10), url);
}
console.log(`${urls.length - failed} of ${urls.length} links open.`);
process.exitCode = failed ? 1 : 0;

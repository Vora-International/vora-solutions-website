// Opens every outside link once and reports the ones that fail.
import { readFile } from 'node:fs/promises';

const html = await readFile('dist/index.html', 'utf8');
const urls = [...new Set([...html.matchAll(/href="(https:[^"]+)"/g)].map((m) => m[1]))].sort();
let failed = 0;
for (const url of urls) {
  let result;
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; VoraLinkCheck/1.0)' },
      signal: AbortSignal.timeout(20000),
    });
    result = response.status;
    if (!response.ok) failed++;
  } catch (error) {
    result = error.cause?.code || error.name;
    failed++;
  }
  console.log(String(result).padEnd(10), url);
}
console.log(`${urls.length - failed} of ${urls.length} links open.`);
process.exitCode = failed ? 1 : 0;

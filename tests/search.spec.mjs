import { INFO, PAGES, expect, go, test } from './helpers.mjs';

const listed = PAGES.filter((name) => INFO[name].index !== false);

test.beforeEach(({ isMobile }) => test.skip(isMobile, 'the same at every size'));

test('every page tells search engines what it is', async ({ request }) => {
  const titles = new Set();
  for (const name of PAGES) {
    const { path, title, description } = INFO[name];
    const html = await (await request.get(path)).text();
    const one = (pattern) => {
      const found = [...html.matchAll(pattern)];
      expect(found.length, `${name}: ${pattern}`).toBe(1);
      return found[0][1];
    };
    const shown = one(/<title>([^<]+)<\/title>/g).replaceAll('&amp;', '&');
    expect(shown).toContain(title);
    expect(shown.length, `${name}: title length`).toBeLessThanOrEqual(62);
    expect(titles.has(shown), `${name}: title used twice`).toBe(false);
    titles.add(shown);
    expect(description.length, `${name}: description length`).toBeLessThanOrEqual(160);
    one(/<h1[\s>](.*?)<\/h1>/gs);
    if (INFO[name].index === false) expect(html).toContain('content="noindex"');
    else
      expect(one(/rel="canonical" href="([^"]+)"/g)).toBe(`https://vorainternational.com${path}`);
  }
});

test('the facts for search and AI tools are valid and visible on the page', async ({ page }) => {
  const kinds = {};
  for (const name of listed) {
    await go(page, name);
    const facts = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
      (fact) => JSON.parse(fact),
    );
    const text = (await page.evaluate(() => document.body.textContent)).replace(/\s+/g, ' ');
    for (const item of facts) {
      expect(item['@context']).toBe('https://schema.org');
      kinds[item['@type']] = (kinds[item['@type']] || 0) + 1;
      for (const question of item.mainEntity || []) {
        expect(text).toContain(question.name);
        expect(text).toContain(question.acceptedAnswer.text);
      }
    }
  }
  console.log(`    ${JSON.stringify(kinds)}`);
  expect(kinds.Service).toBe(12);
  expect(kinds.CreativeWork).toBe(8);
  expect(kinds.FAQPage).toBeGreaterThanOrEqual(12);
});

test('the sitemap, robots file and AI summary list every open page', async ({ request }) => {
  const read = async (path) => (await request.get(path)).text();
  const addresses = [...(await read('/sitemap.xml')).matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
  expect(addresses.sort()).toEqual(
    listed.map((name) => `https://vorainternational.com${INFO[name].path}`).sort(),
  );
  for (const address of addresses)
    expect((await request.get(new URL(address).pathname)).status()).toBe(200);
  expect(await read('/robots.txt')).toContain('Sitemap: https://vorainternational.com/sitemap.xml');
  const summary = await read('/llms.txt');
  for (const address of addresses) expect(summary).toContain(`(${address})`);
});

test('old links with # still arrive', async ({ page }) => {
  await page.goto('/#service-pos');
  await expect(page).toHaveURL('/services/point-of-sale');
});

test('a service link fills in the booking form', async ({ page }) => {
  await page.goto('/book-a-call#need=n4&ask=Tech%20planning');
  await expect(page.locator('#n4')).toBeChecked();
  await expect(page.locator('#ms')).toHaveValue('We need: Tech planning.');
});

test('nobody is asked about visit counts while counting is off', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(3000);
  await expect(page.locator('#ck')).toBeHidden();
});

test.describe('analytics', () => {
  // The offline helper would answer before the changed page below could.
  test.use({ serviceWorkers: 'block' });
  test('Google Analytics loads only after a yes, and stops after a no', async ({ page }) => {
    let loads = 0;
    await page.route(/googletagmanager/, (route) => {
      loads++;
      return route.fulfill({ contentType: 'text/javascript', body: '' });
    });
    await page.route('/', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace('data-ga=""', 'data-ga="G-TEST"');
      await route.fulfill({ response, body });
    });
    await page.goto('/');
    await page.locator('#ck').waitFor();
    expect(loads).toBe(0);
    await page.locator('#ck [data-v=yes]').click();
    await expect.poll(() => loads).toBe(1);
    await page.evaluate(() => (document.cookie = '_ga=test; path=/'));
    await page.reload();
    await expect.poll(() => loads).toBe(2);
    await page.locator('footer [data-ck]').click();
    await page.locator('#ck [data-v=no]').click();
    expect(await page.evaluate(() => document.cookie)).not.toContain('_ga');
    await page.reload();
    await page.waitForTimeout(500);
    expect(loads).toBe(2);
  });
});

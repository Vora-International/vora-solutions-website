import { readdirSync } from 'node:fs';
import { INFO, PAGES, answerCookies, expect, go, test } from './helpers.mjs';

test('works offline after one visit, pictures too', async ({ page, context }) => {
  await answerCookies(page);
  await page.goto('/');
  const saved = () =>
    page.evaluate(async () => {
      const [key] = await caches.keys();
      if (!key) return 0;
      const all = await (await caches.open(key)).keys();
      return all.filter((r) => r.url.includes('/img/')).length;
    });
  await expect.poll(saved, { timeout: 40_000 }).toBe(readdirSync('public/img').length);
  await context.setOffline(true);
  await page.reload();
  for (const name of PAGES) await go(page, name);
  await go(page, 'work-brandables');
  const pictures = page.locator('.page.on img');
  for (let i = 0; i < (await pictures.count()); i++) {
    await pictures.nth(i).scrollIntoViewIfNeeded();
    await expect.poll(() => pictures.nth(i).evaluate((e) => e.naturalWidth)).toBeGreaterThan(0);
  }
  await go(page, 'contact');
  await page.getByRole('textbox', { name: /^Name/ }).fill('Sam');
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  await page.getByRole('button', { name: 'Book my call' }).click();
  await expect(page.locator('#bd')).toBeVisible();
});

test('readable on a slow phone connection', async ({ page, context }) => {
  const line = await context.newCDPSession(page);
  await line.send('Network.enable');
  await line.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 400,
    downloadThroughput: (400 * 1024) / 8,
    uploadThroughput: (400 * 1024) / 8,
  });
  const start = Date.now();
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('#rt')).toBeVisible({ timeout: 30_000 });
  const headline = Date.now() - start;
  await expect(page.locator('html')).toHaveClass(/js/, { timeout: 30_000 });
  console.log(`    400 kbit/s: headline ${headline} ms, buttons ready ${Date.now() - start} ms`);
  expect(headline).toBeLessThan(10_000);
  await page.locator('.hq .bkc').click();
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'contact');
});

test('stays usable when half of the files fail', async ({ page }) => {
  await answerCookies(page);
  let n = 0;
  await page.route(/\.(webp|woff2|svg)$/, (r) => (n++ % 2 ? r.continue() : r.abort()));
  await page.goto('/');
  for (const name of PAGES) await go(page, name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('pages still open when JavaScript never arrives', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-page=home]')).toBeVisible();
  // Playwright's own click needs JavaScript in the page, so press the mouse by hand.
  const box = await page.locator('.hq .bkc').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('[data-page=contact]')).toBeVisible();
  await page.goto('/services/point-of-sale');
  await expect(page.locator('h1')).toBeVisible();
  await context.close();
});

test('wrong addresses show the 404 page and a way home', async ({ page }) => {
  await answerCookies(page);
  const response = await page.goto('/old/page?x=1');
  expect(response.status()).toBe(404);
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'not-found');
  await page.locator('.page.on').getByRole('link', { name: 'homepage' }).click();
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'home');
  for (const odd of [
    '/plan',
    '/%E0%A4%A',
    '/"><img src=x onerror=alert(1)>',
    '/__proto__',
    '/../x',
    '/services/nope',
  ]) {
    await page.goto(odd);
    await expect(page.locator('.page.on')).toHaveAttribute('data-page', /not-found|home/);
  }
});

test('survives fast tapping and blocked storage', async ({ page }) => {
  await page.addInitScript(() => {
    const no = () => {
      throw new Error('blocked');
    };
    Storage.prototype.getItem = no;
    Storage.prototype.setItem = no;
  });
  await page.goto('/');
  for (let i = 0; i < 12; i++) {
    const path = INFO[PAGES[i * 2]].path;
    await page.evaluate((to) => location.assign(to), path).catch(() => {});
  }
  // The last tap can still be loading, so ask until About is open.
  await expect(() => go(page, 'about')).toPass();
  await expect(page.locator('.page.on')).toHaveCount(1);
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'about');
  await expect(page.locator('#ck')).toBeVisible();
  await page.locator('#ck [data-v]').first().click();
  await expect(page.locator('#ck')).toBeHidden();
});

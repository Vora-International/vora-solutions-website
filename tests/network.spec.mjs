import { INFO, PAGES, answerCookies, expect, go, test, opensCalendly } from './helpers.mjs';

test('every page can be read offline after one visit', async ({ page, context }) => {
  await answerCookies(page);
  await page.goto('/');
  const saved = (part) =>
    page.evaluate(async (part) => {
      const [key] = await caches.keys();
      if (!key) return 0;
      const all = await (await caches.open(key)).keys();
      return all.filter((r) => r.url.includes(part)).length;
    }, part);
  await expect.poll(() => saved('/work/'), { timeout: 40_000 }).toBe(8);
  // A visitor pays for data: pictures of pages they never open are not downloaded.
  expect(await saved('/img/')).toBeLessThan(30);
  await context.setOffline(true);
  await page.reload();
  for (const name of PAGES) await go(page, name);
  await go(page, 'contact');
  await page.getByRole('textbox', { name: /^Name/ }).fill('Sam');
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  await page.getByRole('button', { name: 'Send by email' }).click();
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
  await opensCalendly(page, () => page.locator('#hc .bkc').click());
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
  const box = await page.locator('#hc .bkc').boundingBox();
  await opensCalendly(page, () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2));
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
  await page.locator('footer [data-ck]').click();
  await expect(page.locator('#ck')).toBeVisible();
  await page.locator('#ck [data-v]').first().click();
  await expect(page.locator('#ck')).toBeHidden();
});

test('a page that is not saved yet says so and gives the phone number', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.evaluate(async () => {
    const [key] = await caches.keys();
    await (await caches.open(key)).delete('/services');
  });
  await context.setOffline(true);
  await page.goto('/services');
  await expect(page.getByRole('heading')).toHaveText('You have no internet.');
  await expect(page.getByRole('link', { name: /Call/ })).toHaveAttribute(
    'href',
    'tel:+254789979124',
  );
  await context.setOffline(false);
  await page.getByRole('link', { name: 'Try again' }).click();
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'services');
});

test('the menu button works before the script arrives', async ({ page, viewport }) => {
  test.skip(viewport.width > 820, 'the menu is already open on a wide screen');
  await page.route(/\.js$/, (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: /^Menu/ }).click();
  await expect(page.locator('#pages')).toBeInViewport();
  await page.locator('#pages').getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL('/work');
});

test('a picture that fails, early or late, never shows a broken icon', async ({ page }) => {
  let count = 0;
  await page.route('**/img/**', (route) => (++count % 2 ? route.abort() : route.continue()));
  for (const address of ['/', '/work', '/work/brandables', '/services']) {
    await page.goto(address);
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            [...document.images].filter(
              (i) =>
                i.currentSrc &&
                i.complete &&
                !i.naturalWidth &&
                getComputedStyle(i).visibility !== 'hidden',
            ).length,
        ),
      )
      .toBe(0);
  }
});

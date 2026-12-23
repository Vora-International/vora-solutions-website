import { PAGES, answerCookies, expect, go, test } from './helpers.mjs';

test.beforeEach(({ page }) => answerCookies(page));

test('every Enlarge button opens its own picture with its own words', async ({ page }) => {
  for (const name of PAGES) {
    await go(page, name);
    for (const button of await page.locator('.page.on .zm').all()) {
      const words = await button.locator('img').getAttribute('alt');
      await button.click();
      const view = page.locator('dialog[open]');
      await expect(view.locator('p')).toContainText(words);
      await expect(view.locator('img')).toHaveAttribute('alt', words);
      await expect
        .poll(() => view.locator('img').evaluate((e) => e.naturalWidth), { message: words })
        .toBeGreaterThan(0);
      await view.getByRole('button', { name: 'Close' }).click();
      await expect(view).toHaveCount(0);
    }
  }
});

test('the services scroll never shows an empty screen', async ({ page }) => {
  await go(page, 'home');
  for (const step of [40, 140, 400]) {
    const empty = await page.evaluate(async (step) => {
      const box = document.querySelector('.lps');
      const start = box.getBoundingClientRect().top + scrollY;
      const end = start + box.offsetHeight - innerHeight;
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      let empty = 0;
      for (let y = start; y <= end; y += step) {
        scrollTo({ top: y, behavior: 'instant' });
        await frame();
        await frame();
        const seen = [...box.querySelectorAll('.lpi')].some((panel) => {
          const style = (e) => getComputedStyle(e);
          return (
            style(panel).visibility === 'visible' &&
            +style(panel.querySelector('.lin')).opacity > 0.9 &&
            [...panel.querySelectorAll('.lin b')].every((b) => +style(b).opacity > 0.2)
          );
        });
        if (!seen) empty++;
      }
      return empty;
    }, step);
    expect(empty, `${step} pixels at a time`).toBe(0);
  }
});

test('contact is easy to find, and pages with samples only are not linked', async ({
  page,
  isMobile,
}) => {
  await go(page, 'home');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.locator('#nav').getByRole('link', { name: 'Contact' })).toBeVisible();
  await expect(page.locator('footer').getByRole('link', { name: 'Contact' })).toHaveCount(1);
  for (const name of PAGES) {
    await go(page, name);
    await expect(page.locator('a[href="/track-a-project"], a[href="/invoices"]')).toHaveCount(0);
  }
});

test('the footer icons and the facts for Google name the same profiles', async ({ page }) => {
  await go(page, 'home');
  const icons = page.getByRole('navigation', { name: 'Social media' }).getByRole('link');
  await expect(icons).toHaveCount(5);
  const facts = await page.locator('script[type="application/ld+json"]').allTextContents();
  for (const icon of await icons.all()) {
    expect(facts.join()).toContain(await icon.getAttribute('href'));
    await expect(icon).toHaveAttribute('rel', 'me noopener');
    await expect(icon).toHaveAccessibleName(/^Vora International on /);
    const box = await icon.boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
});

test('each service can be picked, shows its tools and leads to its page', async ({ page }) => {
  await go(page, 'services');
  const services = page.locator('.sx');
  await expect(services).toHaveCount(12);
  for (let i = 11; i >= 0; i--) {
    const service = services.nth(i);
    const button = service.getByRole('button');
    // The first one is open from the start.
    if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.sx.on')).toHaveCount(1);
    await expect(button).toBeInViewport();
    expect(await service.locator('.tus li').count()).toBeGreaterThan(0);
    await expect(service).toContainText('We use these tools, and many more.');
    const link = service.getByRole('link');
    await link.click();
    await expect(page).toHaveURL(/\/services\/./);
    await go(page, 'services');
  }
});

import { readFileSync } from 'node:fs';
import { answerCookies, expect, go, test } from './helpers.mjs';

test.beforeEach(({ page }) => answerCookies(page));

test('every brand download gives the right file', async ({ page }) => {
  await go(page, 'brand');
  const links = page.locator('a[download]');
  await expect(links).toHaveCount(13);
  for (const link of await links.all()) {
    const href = await link.getAttribute('href');
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    // Chrome drops the eleventh download when a page starts more than ten in a second.
    await page.waitForTimeout(150);
    expect(download.suggestedFilename()).toBe(href.split('/').pop());
    expect(readFileSync(await download.path()).equals(readFileSync(`public${href}`))).toBe(true);
  }
});

test('pressing a colour copies its code', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await go(page, 'brand');
  for (const colour of await page.locator('[data-copy]').all()) {
    const code = await colour.getAttribute('data-copy');
    await colour.click();
    await expect(colour.locator('b')).toHaveText('Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
    await expect(colour.locator('b')).toHaveText(code);
  }
});

test('the brand kit leads to Brandfetch', async ({ page }) => {
  await go(page, 'brand');
  await expect(page.getByRole('link', { name: 'Open on Brandfetch' })).toHaveAttribute(
    'href',
    'https://brandfetch.com/vorainternational.com',
  );
});

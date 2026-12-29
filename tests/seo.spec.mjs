import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const pages = JSON.parse(readFileSync('src/pages.json', 'utf8'));

test('every picture is described and no bold tag is empty, on every page', async ({ page }) => {
  test.setTimeout(120_000);
  for (const { path } of Object.values(pages)) {
    await page.goto(path);
    const bad = await page.evaluate(() => [
      ...[...document.images].filter((i) => !i.alt.trim()).map((i) => i.outerHTML.slice(0, 90)),
      ...[...document.querySelectorAll('b, strong')]
        .filter((b) => !b.textContent.trim())
        .map((b) => b.parentElement.outerHTML.slice(0, 90)),
    ]);
    expect(bad, path).toEqual([]);
  }
});

test('the big close-up pictures wait for the first scroll', async ({ page }) => {
  const big = [];
  page.on('request', (r) => r.url().includes('-2x.webp') && big.push(r.url()));
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(3500);
  expect(big).toEqual([]);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => big.length).toBe(5);
});

import { readdirSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

export const PAGES = readdirSync('src/pages').map((f) => f.replace('.html', ''));

// Every test fails if the page throws an error or logs one.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      const network = /Failed to load resource|ERR_/.test(m.text());
      if (m.type() === 'error' && !network) errors.push(m.text());
    });
    await use(page);
    expect(errors, 'errors in the page').toEqual([]);
  },
});
export { expect };

export const answerCookies = (page) =>
  page.addInitScript(() => {
    try {
      localStorage.setItem('vora-visits', 'no');
    } catch {
      // Storage can be blocked.
    }
  });

export const go = async (page, name) => {
  await page.evaluate((n) => (location.hash = n), name);
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', name);
};

export const current = (page) => page.locator('.page.on').getAttribute('data-page');

import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

export const INFO = JSON.parse(readFileSync('src/pages.json', 'utf8'));
export const CALENDLY = 'https://calendly.com/voraglobal1/30min';
export const PAGES = Object.keys(INFO);
const names = Object.fromEntries(PAGES.map((name) => [INFO[name].path, name]));

// The page a link leads to: /services/integrations → service-links
export const leadsTo = (href) => names[href.split('#')[0]];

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
  await page.goto(INFO[name].path);
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', name);
};

export const current = (page) => page.locator('.page.on').getAttribute('data-page');

// Presses a call button and checks that Calendly opens in a new tab.
export const opensCalendly = async (page, press) => {
  const context = page.context();
  await context.route(/^https:\/\/calendly\.com/, (route) =>
    route.fulfill({ contentType: 'text/html', body: 'calendar' }),
  );
  const [tab] = await Promise.all([context.waitForEvent('page'), press()]);
  await expect(tab).toHaveURL(CALENDLY);
};

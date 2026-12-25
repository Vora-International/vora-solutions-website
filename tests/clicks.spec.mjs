import { PAGES, answerCookies, expect, go, leadsTo, test } from './helpers.mjs';

test.beforeEach(async ({ page }) => {
  await answerCookies(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('every page opens, fits the screen and shows its pictures', async ({ page }) => {
  await page.goto('/');
  const wrong = [];
  for (const name of PAGES) {
    await go(page, name);
    wrong.push(
      ...(await page.evaluate(async (n) => {
        const out = [];
        const root = document.documentElement;
        if (root.scrollWidth > innerWidth) out.push(`${n}: ${root.scrollWidth}px wide`);
        if (!document.querySelector('.page.on h1')?.textContent.trim()) out.push(`${n}: no h1`);
        if (!document.title) out.push(`${n}: no title`);
        for (const img of document.querySelectorAll('.page.on img')) {
          img.loading = 'eager';
          await img.decode().catch(() => out.push(`${n}: broken picture ${img.src}`));
        }
        return out;
      }, name)),
    );
  }
  expect(wrong).toEqual([]);
});

test('every link inside every page goes where it says', async ({ page }) => {
  await page.goto('/');
  let clicks = 0;
  for (const name of PAGES) {
    await go(page, name);
    const links = page.locator('.page.on a[href^="/"]');
    for (let i = 0; i < (await links.count()); i++) {
      const link = links.nth(i);
      if (!(await link.isVisible())) continue;
      const target = leadsTo(await link.getAttribute('href'));
      await link.click();
      await expect(page.locator('.page.on'), `${name} → ${target}`).toHaveAttribute(
        'data-page',
        target,
      );
      await expect(page.locator('.page.on h1').first()).toBeInViewport();
      clicks++;
      if (target !== name) await go(page, name);
    }
  }
  console.log(`    ${clicks} links clicked`);
});

test('every header, menu and footer link works', async ({ page }) => {
  await page.goto('/');
  let clicks = 0;
  const small = page.viewportSize().width <= 820;
  for (const area of ['header', 'footer']) {
    const links = page.locator(`${area} a[href^="/"]`);
    for (let i = 0; i < (await links.count()); i++) {
      const link = links.nth(i);
      const target = leadsTo(await link.getAttribute('href'));
      await go(page, target === 'work' ? 'about' : 'work');
      if (area === 'header' && !(await link.isVisible())) {
        if (small) await page.locator('#mb').click();
      }
      if (area === 'header' && !(await link.isVisible())) {
        await page.keyboard.press('Escape');
        if (small && (await page.locator('nav.o').count())) await page.locator('#mb').click();
        expect(await link.evaluate((e) => !!e.closest('.bkc, .nvm')), target).toBe(true);
        continue;
      }
      await link.click();
      await expect(page.locator('.page.on')).toHaveAttribute('data-page', target);
      clicks++;
    }
  }
  console.log(`    ${clicks} links clicked`);
  expect(clicks).toBeGreaterThan(10);
});

test('every button on every page does something', async ({ page }) => {
  await page.goto('/');
  const dead = [];
  let clicks = 0;
  const state = () =>
    page.evaluate(() => {
      const attrs = [...document.querySelectorAll('.page.on *, dialog, body, .ck, #ck')]
        .map((e) => [...e.attributes].map((a) => a.name + a.value).join())
        .join('|');
      const typed = [...document.querySelectorAll('input')].map((e) => e.value).join();
      const text = document.querySelector('.page.on').innerText;
      return attrs + typed + text + Math.round(scrollY) + document.activeElement.id;
    });
  for (const name of PAGES) {
    await go(page, name);
    const buttons = page.locator('.page.on button, .page.on summary');
    for (let i = 0; i < (await buttons.count()); i++) {
      const button = buttons.nth(i);
      if (!(await button.isVisible())) continue;
      await button.scrollIntoViewIfNeeded();
      const chosen = (await button.getAttribute('aria-pressed')) === 'true';
      const before = await state();
      await button.click();
      await page.waitForTimeout(40);
      clicks++;
      if (!chosen && (await state()) === before)
        dead.push(
          `${name}: ${(await button.innerText()) || (await button.getAttribute('aria-label'))}`,
        );
      // Pressing the open service leads to its page.
      if (!(await page.locator(`.page.on[data-page="${name}"]`).count())) await go(page, name);
      // A closed list hides the buttons inside it, so open it again.
      const shut = await button.evaluate((e) => e.matches('.lgb summary') && !e.parentElement.open);
      if (shut) await button.click();
      if (await page.locator('dialog[open]').count()) {
        await page.locator('dialog[open] button').first().click();
        await expect(page.locator('dialog[open]')).toHaveCount(0);
      }
    }
  }
  console.log(`    ${clicks} buttons clicked`);
  expect(dead).toEqual([]);
});

test('every outside link leaves for the right address in a new tab', async ({ page, context }) => {
  await context.route(/^https:\/\//, (route) =>
    route.fulfill({ contentType: 'text/html', body: 'outside' }),
  );
  await page.goto('/');
  let clicks = 0;
  for (const name of PAGES) {
    await go(page, name);
    const links = page.locator('.page.on a[href^="https:"]');
    for (let i = 0; i < (await links.count()); i++) {
      if (!(await links.nth(i).isVisible())) continue;
      const href = await links.nth(i).evaluate((a) => a.href);
      const [tab] = await Promise.all([context.waitForEvent('page'), links.nth(i).click()]);
      await tab.waitForLoadState();
      expect(tab.url()).toBe(href);
      await tab.close();
      clicks++;
    }
  }
  console.log(`    ${clicks} outside links clicked`);
});

test('the back button returns to the same place', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => scrollTo(0, 900));
  await page.waitForTimeout(150);
  await page.locator('.page.on a[href^="/services/"]').first().click();
  await expect(page.locator('.page.on')).not.toHaveAttribute('data-page', 'home');
  const left = await page.evaluate(() => history.length);
  expect(left).toBeGreaterThan(1);
  await page.goBack();
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'home');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
});

test('the cookie question can be answered, and stays answered', async ({ browser, baseURL }) => {
  for (const choice of [0, 1]) {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: 'Cookie choices', exact: true }).click();
    await expect(page.locator('#ck')).toBeVisible();
    await page.locator('#ck [data-v]').nth(choice).click();
    await expect(page.locator('#ck')).toBeHidden();
    await page.reload();
    await page.waitForTimeout(3000);
    await expect(page.locator('#ck')).toBeHidden();
    await page.getByRole('button', { name: 'Cookie choices', exact: true }).click();
    await expect(page.locator('#ck')).toBeVisible();
    await context.close();
  }
});

test('no unfinished text and no prices are left', async ({ page }) => {
  for (const name of PAGES) {
    await go(page, name);
    const text = await page.evaluate(() => document.body.textContent);
    expect(text, name).not.toMatch(/PLACEHOLDER|lorem ipsum|TODO|undefined|\bNaN\b|\{\{/);
    expect(text, name).not.toMatch(/KSh|US\$|From \$|Estimate my price/);
  }
});

test('no section is used on two pages', async ({ page }) => {
  const seen = {};
  for (const name of PAGES) {
    await go(page, name);
    const titles = await page.locator('.page.on .hd').allTextContents();
    for (const title of titles) (seen[title.trim()] ??= []).push(name);
  }
  expect(Object.entries(seen).filter(([, pages]) => pages.length > 1)).toEqual([]);
});

test('every service in the scrolling section can be read and clicked', async ({ page }) => {
  let clicks = 0;
  for (const name of ['home']) {
    await go(page, name);
    const section = page.locator('.page.on .lps');
    const count = await section.locator('.lpi').count();
    const to = (step) =>
      section.evaluate(
        (e, [k, n]) => {
          const top = e.getBoundingClientRect().top + scrollY;
          scrollTo(0, top + ((e.offsetHeight - innerHeight) * k) / (n - 1));
        },
        [step, count],
      );
    for (let step = 0; step < count; step++) {
      await to(step);
      const item = section.locator('.lpi').nth(step);
      await expect(item).toHaveClass(/\bon\b/);
      await expect(section.locator('.lpi.on')).toHaveCount(1);
      const fits = await item.evaluate((e) => {
        const card = e.parentElement.getBoundingClientRect();
        const first = e.querySelector('h3').getBoundingClientRect();
        const last = e.querySelector('p').getBoundingClientRect();
        return first.top >= card.top && last.bottom <= card.bottom && first.left >= card.left;
      });
      expect(fits, `${name}, step ${step}`).toBe(true);
      const links = item.locator('a');
      for (let i = 0; i < (await links.count()); i++) {
        const target = leadsTo(await links.nth(i).getAttribute('href'));
        await links.nth(i).click();
        await expect(page.locator('.page.on')).toHaveAttribute('data-page', target);
        clicks++;
        await go(page, name);
        await to(step);
        await expect(item).toHaveClass(/\bon\b/);
      }
    }
  }
  console.log(`    ${clicks} services clicked`);
  const total = await page.locator('.lpi a').count();
  expect(clicks).toBe(total);
  expect(total).toBeGreaterThan(70);
});

test('the footer brand kit link opens Brandfetch in a new tab', async ({ page, context }) => {
  await context.route(/^https:\/\//, (route) =>
    route.fulfill({ contentType: 'text/html', body: 'outside' }),
  );
  await page.goto('/');
  const link = page.locator('footer').getByRole('link', { name: 'Brand kit' });
  const [tab] = await Promise.all([context.waitForEvent('page'), link.click()]);
  await tab.waitForLoadState();
  expect(tab.url()).toBe('https://brandfetch.com/vorainternational.com');
});

import { answerCookies, expect, go, test } from './helpers.mjs';

test.beforeEach(({ page }) => answerCookies(page));

const visibleCalls = (page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll('.bkc, #mc')].filter((e) => {
        const box = e.getBoundingClientRect();
        const seen = e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
        return seen && box.width > 40 && box.bottom > 78 - 40 && box.top < innerHeight;
      }).length,
  );

test('the headline shows eight messages, each with its own changing logos', async ({ page }) => {
  await page.goto('/');
  const seen = new Map();
  const bad = [];
  const end = Date.now() + 85_000;
  while (Date.now() < end && (seen.size < 8 || [...seen.values()].some((s) => s.size < 3))) {
    const now = await page.evaluate(() => {
      const text = (id) =>
        [...document.querySelectorAll(`#${id} .ro:not(.out)`)].map((e) => e.textContent);
      const shape = (css) => document.querySelector(css).getAttribute('d');
      return {
        a: text('r1'),
        b: text('r2'),
        tile: shape('.ap.act path'),
        chip: shape('#rc .ro:not(.out) path'),
        busy: !!document.querySelector('#rt .sel, #rt .cur, #rt .gone'),
        wide: document.documentElement.scrollWidth > innerWidth,
      };
    });
    if (now.a.length !== 1 || now.b.length !== 1 || now.tile !== now.chip || now.wide)
      bad.push({ ...now, tile: now.tile.slice(0, 12), chip: now.chip.slice(0, 12) });
    if (now.busy) continue;
    const line = `Stop ${now.a[0]} Get ${now.b[0]}`;
    if (!seen.has(line)) seen.set(line, new Set());
    seen.get(line).add(now.chip);
    await page.waitForTimeout(150);
  }
  for (const [line, logos] of seen) console.log(`    ${line} (${logos.size} logos)`);
  expect(bad).toEqual([]);
  expect(seen.size).toBe(8);
  expect(Math.min(...[...seen.values()].map((s) => s.size))).toBe(3);
});

test('the scrolling section lands sharp, forwards and backwards', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('.page.on .lps');
  const to = (k) =>
    section.evaluate((e, step) => {
      const top = e.getBoundingClientRect().top + scrollY;
      scrollTo(0, top + ((e.offsetHeight - innerHeight) * step) / 11);
    }, k);
  for (const step of [0, 1, 5, 11, 3, 0]) {
    await to(step);
    const heading = section.locator('.lpi').nth(step).locator('h3');
    await expect
      .poll(() => section.locator('.typing, .wait, .out, .caw, .lpi.unc').count())
      .toBe(0);
    const [label, text, hidden] = await heading.evaluate((e) => [
      e.getAttribute('aria-label'),
      e.querySelector('.lin').textContent.replace(/\s+/g, ' ').trim(),
      [...e.querySelectorAll('b')].filter((b) => getComputedStyle(b).opacity !== '1').length,
    ]);
    expect(text).toBe(label);
    expect(hidden).toBe(0);
    await expect
      .poll(() =>
        section
          .locator('.lpi')
          .evaluateAll(
            (all) => all.filter((e) => e.checkVisibility({ visibilityProperty: true })).length,
          ),
      )
      .toBe(1);
  }
});

test('the services menu stays open under the mouse', async ({ page, isMobile }) => {
  test.skip(isMobile || page.viewportSize().width <= 820, 'mouse only');
  await page.goto('/');
  await page.evaluate(() => scrollTo(0, 1500));
  await page.locator('#svb').click();
  await page.waitForTimeout(900);
  await expect(page.locator('#mmp')).toBeVisible();
  await page.locator('#mmp a').nth(4).click();
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'service-booking');
});

test('the headline is selected, then typed letter by letter', async ({ page }) => {
  await page.goto('/');
  const first = await page.locator('#r1').textContent();
  // Watched inside the page from the start, because typing is faster than a slow machine can ask.
  await page.evaluate(() => {
    const line = document.getElementById('r1');
    window.typed = new Set();
    new MutationObserver(() => {
      if (line.querySelector('.cur')) window.typed.add(line.querySelectorAll('b.y').length);
    }).observe(line, { childList: true, subtree: true, attributes: true });
  });
  await page.locator('#r1.sel').waitFor({ timeout: 9000 });
  expect(await page.locator('#r1').textContent()).toBe(first);
  await page.waitForFunction(() => window.typed.size && !document.querySelector('#r1 .cur'));
  const steps = await page.evaluate(() => [...window.typed]);
  expect(steps.length).toBeGreaterThan(2);
  await expect(page.locator('#rt .cur, #rt .sel, #rt .gone')).toHaveCount(0);
  expect(await page.locator('#r1').textContent()).not.toBe(first);
});

test('each kind of work has its own effect', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('.page.on .lps');
  const to = (k) =>
    section.evaluate((e, step) => {
      const top = e.getBoundingClientRect().top + scrollY;
      scrollTo(0, top + ((e.offsetHeight - innerHeight) * step) / 11);
    }, k);
  await to(8);
  const security = section.locator('.lpi').nth(8);
  await expect(security).toHaveClass(/unc/);
  await expect(security).not.toHaveClass(/unc/);
  for (const [step, part] of [
    [0, '.brw'],
    [7, '.vf'],
    [6, '.bx'],
  ]) {
    await to(step);
    const frame = section.locator('.lpi').nth(step).locator(part);
    await expect.poll(() => frame.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    await page.waitForTimeout(1000);
    const box = await frame.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  }
});

test('page headings are typed once and end complete, without moving the page', async ({ page }) => {
  await page.goto('/');
  for (const name of ['services', 'about', 'work', 'invoices']) {
    await go(page, name);
    const h1 = page.locator('.page.on h1').first();
    const heights = new Set();
    for (let i = 0; i < 12; i++) {
      heights.add(await h1.evaluate((e) => e.offsetHeight));
      await page.waitForTimeout(100);
    }
    expect(heights.size, name).toBe(1);
    await expect(page.locator('.page.on h1.typing, .page.on h1 .caw')).toHaveCount(0);
  }
});

test('logos never touch the headline or the buttons', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 9; i++) {
    const hits = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const text = [...document.querySelectorAll('#rt, .hq p, .hq .cta > *')].map(box);
      return [...document.querySelectorAll('.ap')]
        .filter((e) => e.checkVisibility())
        .map(box)
        .filter((a) =>
          text.some(
            (b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
          ),
        ).length;
    });
    expect(hits).toBe(0);
    await page.waitForTimeout(1000);
  }
});

test('only one call button is on screen at a time', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(900);
  const counts = [];
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 250) {
    await page.evaluate((top) => scrollTo(0, top), y);
    await page.waitForTimeout(650);
    counts.push(await visibleCalls(page));
  }
  console.log(`    call buttons on screen while scrolling: ${counts.join(' ')}`);
  expect(Math.max(...counts)).toBe(1);
  expect(counts[0]).toBe(1);
});

test('never two call buttons, at any position near a button', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vora-visits', 'no'));
  await page.goto('/');
  await page.waitForTimeout(900);
  const places = await page.evaluate(() =>
    [...document.querySelectorAll('.page.on .bkc, footer .bkc')].flatMap((button) => {
      const box = button.getBoundingClientRect();
      const start = box.top + scrollY - innerHeight - 160;
      const end = box.bottom + scrollY + 40;
      const last = document.documentElement.scrollHeight - innerHeight;
      const steps = [];
      for (let y = Math.max(0, start); y <= Math.min(end, last); y += 40) steps.push(y);
      return steps;
    }),
  );
  const wrong = [];
  for (const y of places) {
    await page.evaluate((top) => scrollTo(0, top), y);
    await page.waitForTimeout(500);
    const count = await visibleCalls(page);
    if (count > 1) wrong.push(`${count} at ${Math.round(y)}px`);
  }
  console.log(`    ${places.length} positions checked`);
  expect(wrong).toEqual([]);
});

test('the four steps play as the page moves, and play back', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vora-visits', 'no'));
  await page.goto('/');
  const steps = page.locator('.page.on .edt li');
  const played = () =>
    steps.evaluateAll((all) => all.map((step) => Number(step.style.getPropertyValue('--q'))));
  const to = (place) =>
    page.evaluate((share) => {
      const box = document.querySelector('.page.on .edt').getBoundingClientRect();
      scrollTo(0, box.top + scrollY - innerHeight + share * (innerHeight + box.height));
    }, place);
  await expect(steps).toHaveCount(4);
  await to(0);
  await expect.poll(played).toEqual([0, 0, 0, 0]);
  await to(0.9);
  await expect.poll(played).toEqual([1, 1, 1, 1]);
  await to(0);
  await expect.poll(played).toEqual([0, 0, 0, 0]);
});

test('legal pages mark the page and the part being read', async ({ page }) => {
  for (const name of ['privacy', 'cookies', 'terms', 'client-terms', 'accessibility']) {
    await go(page, name);
    const tab = page.locator('.page.on .lgt [aria-current="page"]');
    await expect(tab).toHaveAttribute('href', `/${name}`);
    await expect(tab).toBeInViewport({ ratio: 0.95 });
    if (page.viewportSize().width < 860) await page.locator('.page.on .lgb summary').click();
    const last = page.locator('.page.on .lgb [data-go]').last();
    await last.click();
    await expect(last).toHaveAttribute('aria-current', 'true');
  }
});

test('the header fits at every width', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the window is resized by this test');
  await page.goto('/');
  for (const width of [
    340, 430, 600, 740, 759, 760, 761, 800, 819, 820, 821, 860, 960, 1100, 1600,
  ]) {
    await page.setViewportSize({ width, height: 760 });
    const menu = page.locator('#nav');
    if (width <= 820) await expect(menu, `${width}px`).toBeHidden();
    else await expect(menu, `${width}px`).toBeVisible();
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra, `sideways scroll at ${width}px`).toBe(0);
  }
});

test('the call button plays: badge, plus, person, "Let’s talk"', async ({ page, isMobile }) => {
  await page.goto('/');
  const button = page.locator('.hq .bkc');
  const shown = (part) => button.locator(part).evaluate((e) => Number(getComputedStyle(e).opacity));
  if (!isMobile) {
    expect(await shown('.k1')).toBe(1);
    await button.hover();
  } else await expect(button).toHaveClass(/play/, { timeout: 5000 });
  await expect.poll(() => shown('.k3')).toBe(1);
  await expect.poll(() => shown('.k6')).toBe(1);
  expect(await shown('.k1')).toBe(0);
  if (!isMobile) await page.mouse.move(5, 400);
  await expect.poll(() => shown('.k1')).toBe(1);
  await expect.poll(() => shown('.k6')).toBe(0);
  await button.click();
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'contact');
});

test('pause stops the movement and play starts it again', async ({ page }) => {
  await page.goto('/');
  const line = () => page.locator('#r2 .ro:not(.out)').textContent();
  await page.locator('#pz').click();
  await page.waitForTimeout(800);
  const held = await line();
  await page.waitForTimeout(7500);
  expect(await line()).toBe(held);
  await page.locator('#pz').click();
  await expect.poll(line, { timeout: 9000 }).not.toBe(held);
});

test('nothing moves for people who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const first = await page.locator('#rt').innerText();
  await page.waitForTimeout(8000);
  expect(await page.locator('#rt').innerText()).toBe(first);
});

test('movement is smooth', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1000);
  const slow = await page.evaluate(
    () =>
      new Promise((done) => {
        const gaps = [];
        let last = performance.now();
        const tick = (now) => {
          gaps.push(now - last);
          last = now;
          if (gaps.length < 300) requestAnimationFrame(tick);
          else done(gaps.slice(5).filter((g) => g > 50).length);
        };
        requestAnimationFrame(tick);
      }),
  );
  console.log(`    frames slower than 50 ms: ${slow} of 295`);
  expect(slow).toBeLessThan(15);
});

test('the menu works by touch, mouse and keyboard', async ({ page }) => {
  await page.goto('/');
  const services = page.locator('#svb');
  if (page.viewportSize().width <= 820) {
    await page.locator('#mb').click();
    await expect(page.locator('#nav')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#nav')).toBeHidden();
    await page.locator('#mb').click();
  }
  await services.focus();
  await page.keyboard.press('Enter');
  await expect(services).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(services).toHaveAttribute('aria-expanded', 'false');
  await go(page, 'about');
});

test('a keyboard alone can reach the booking page', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    const place = await page.evaluate(() => {
      const e = document.activeElement;
      return {
        call: !!e.closest('.hq .bkc'),
        seen: e.checkVisibility({ visibilityProperty: true }),
      };
    });
    expect(place.seen).toBe(true);
    if (!place.call) continue;
    await page.keyboard.press('Enter');
    await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'contact');
    return;
  }
  throw new Error('The call button was not reached in 30 tabs');
});

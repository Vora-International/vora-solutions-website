import { answerCookies, expect, go, test, opensCalendly } from './helpers.mjs';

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

test('the headline shows four messages, and each lights up its own paper', async ({ page }) => {
  await page.goto('/');
  const seen = new Map();
  const end = Date.now() + 50_000;
  while (Date.now() < end && seen.size < 4) {
    const now = await page.evaluate(() => ({
      a: document.querySelector('#r1').textContent,
      b: document.querySelector('#r2').textContent,
      paper: [...document.querySelectorAll('.osp.act')].map((e) => e.dataset.i).join(),
      busy: !!document.querySelector('#rt .sel, #rt .cur, #rt .gone, #rt .out'),
      wide: document.documentElement.scrollWidth > innerWidth,
    }));
    expect(now.wide).toBe(false);
    if (!now.busy) seen.set(`Stop ${now.a} Get ${now.b}`, now.paper);
    await page.waitForTimeout(150);
  }
  expect(seen.size).toBe(4);
  expect(new Set(seen.values()).size).toBe(4);
});

const toMoment = (page, k) =>
  page.evaluate((k) => {
    const box = document.getElementById('hz');
    const top = box.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + ((box.offsetHeight - innerHeight) / 6.2) * k, behavior: 'instant' });
  }, k);

test('the order story lands complete at each moment, forwards and backwards', async ({ page }) => {
  await page.goto('/');
  for (const step of [1.2, 2.2, 3.2, 4.2, 5.2, 6.2, 3.2, 1.2]) {
    await toMoment(page, step);
    const now = page.locator('.ocap').nth(Math.floor(step) - 1);
    await expect(now).toHaveClass(/\bon\b/);
    await expect(page.locator('.ocap.on')).toHaveCount(1);
    await expect
      .poll(() =>
        now.evaluate(
          (e) =>
            [...e.querySelectorAll('.otx h2, .otx h3, .otx p, .otx a')].filter(
              (b) => getComputedStyle(b).opacity !== '1',
            ).length,
        ),
      )
      .toBe(0);
    const fits = await now.locator('.otx').evaluate((e) => {
      const box = e.getBoundingClientRect();
      return box.top >= 78 && box.left >= 0 && box.right <= innerWidth && box.bottom < innerHeight;
    });
    expect(fits, `moment ${step}`).toBe(true);
  }
});

test('the stage is never empty while the story plays', async ({ page }) => {
  await page.goto('/');
  for (let k = 0; k <= 6.2; k += 0.13) {
    await toMoment(page, k);
    await page.waitForTimeout(140);
    const seen = await page.evaluate(() => {
      const strong = (e) => {
        const css = getComputedStyle(e);
        return css.visibility === 'visible' && +css.opacity > 0.25;
      };
      return [...document.querySelectorAll('#hc, .osp, .oph')].some(strong);
    });
    expect(seen, `at ${k.toFixed(2)}`).toBe(true);
  }
});

test('the photo never covers the words beside it', async ({ page }) => {
  await page.goto('/');
  for (const [step, name] of [
    [1.2, 'web'],
    [2.2, 'file'],
    [3.2, 'bell'],
    [4.2, 'till'],
    [5.2, 'stack'],
    [6.2, 'cable'],
  ]) {
    await toMoment(page, step);
    await page.waitForTimeout(1500);
    const hit = await page.evaluate((name) => {
      const a = document.querySelector('.ocap.on .otx').getBoundingClientRect();
      const b = document.querySelector(`[data-p="${name}"]`).getBoundingClientRect();
      return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }, name);
    expect(hit, `${name} at ${step}`).toBe(false);
  }
});

test('the headline is selected, then typed letter by letter', async ({ page }) => {
  await page.goto('/');
  const first = await page.locator('#r1').textContent();
  // Watched inside the page from the start, because typing is faster than a slow machine can ask.
  await page.evaluate(() => {
    const line = document.getElementById('r1');
    window.typed = new Set();
    new MutationObserver(() => {
      if (line.matches('.sel')) window.picked ??= line.textContent;
      if (line.querySelector('.cur')) window.typed.add(line.querySelectorAll('b.y').length);
    }).observe(line, { childList: true, subtree: true, attributes: true });
  });
  await page.waitForFunction(() => window.picked, null, { timeout: 15_000 });
  expect(await page.evaluate(() => window.picked)).toBe(first);
  await page.waitForFunction(() => window.typed.size && !document.querySelector('#r1 .cur'));
  const steps = await page.evaluate(() => [...window.typed]);
  expect(steps.length).toBeGreaterThan(2);
  await expect(page.locator('#rt .cur, #rt .sel, #rt .gone')).toHaveCount(0);
  expect(await page.locator('#r1').textContent()).not.toBe(first);
});

test('page headings are whole from the first moment and never move', async ({ page }) => {
  for (const name of ['services', 'about', 'work', 'invoices']) {
    await go(page, name);
    const h1 = page.locator('.page.on h1').first();
    const seen = new Set();
    for (let i = 0; i < 12; i++) {
      seen.add(await h1.evaluate((e) => e.offsetHeight + e.innerText));
      await page.waitForTimeout(100);
    }
    expect(seen.size, name).toBe(1);
    await expect(page.locator('main h1 b, main h2 b')).toHaveCount(0);
  }
});

test('papers never touch the headline or the buttons', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(600);
  const hits = await page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect();
    const text = [...document.querySelectorAll('#rt, #hc > p, #hc .cta > *')].map(box);
    return [...document.querySelectorAll('.osp')]
      .map(box)
      .filter((a) =>
        text.some(
          (b) =>
            a.left < b.right - 6 &&
            a.right > b.left + 6 &&
            a.top < b.bottom - 6 &&
            a.bottom > b.top + 6,
        ),
      ).length;
  });
  expect(hits).toBe(0);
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
  const button = page.locator('#hc .bkc');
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
  await opensCalendly(page, () => button.click());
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

test('the menu opens on small screens, and Services goes to its page', async ({ page }) => {
  await page.goto('/');
  if (page.viewportSize().width <= 820) {
    await page.locator('#mb').click();
    await expect(page.locator('#nav')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#nav')).toBeHidden();
    await page.locator('#mb').click();
  }
  await page.locator('#nav').getByRole('link', { name: 'Services' }).click();
  await expect(page.locator('.page.on')).toHaveAttribute('data-page', 'services');
});

test('a keyboard alone can open the calendar', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    const place = await page.evaluate(() => {
      const e = document.activeElement;
      return {
        call: !!e.closest('#hc .bkc'),
        seen: e.checkVisibility({ visibilityProperty: true }),
      };
    });
    expect(place.seen).toBe(true);
    if (!place.call) continue;
    await opensCalendly(page, () => page.keyboard.press('Enter'));
    return;
  }
  throw new Error('The call button was not reached in 30 tabs');
});

const project = {
  start: (page) =>
    page.evaluate(() => {
      const box = document.getElementById('hzs');
      scrollTo({ top: box.getBoundingClientRect().top + scrollY + 2, behavior: 'instant' });
    }),
  // The project at the front: its words are whole, and nothing covers them.
  front: (page, i) =>
    page
      .locator('.hzi')
      .nth(i)
      .evaluate((e) => {
        const words = e.querySelector('.hzt').getBoundingClientRect(),
          more = e.querySelector('.hzn > span').getBoundingClientRect(),
          bar = document.querySelector('.mc.on')?.getBoundingClientRect(),
          low = bar?.height ? bar.top : innerHeight;
        return (
          words.left >= 0 && words.right <= innerWidth + 1 && words.top >= 78 && more.bottom <= low
        );
      }),
};

test('scrolling down moves the projects sideways, and every one is whole', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 4; i++) {
    await page.evaluate((i) => {
      const box = document.getElementById('hzs');
      const top = box.getBoundingClientRect().top + scrollY;
      const row = box.querySelector('.hzl');
      const far = row.scrollWidth - innerWidth;
      const at = Math.min(1, (row.children[i].offsetLeft - row.children[0].offsetLeft) / far);
      scrollTo({ top: top + (box.offsetHeight - innerHeight) * at, behavior: 'instant' });
    }, i);
    await expect.poll(() => project.front(page, i)).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the arrows move the projects and are never dead', async ({ page }) => {
  await page.goto('/');
  await project.start(page);
  for (const i of [1, 2, 3, 0]) {
    await page.locator('#hzn').click();
    await expect.poll(() => project.front(page, i)).toBe(true);
    await page.waitForTimeout(1000);
  }
  await page.locator('#hzb').click();
  await expect.poll(() => project.front(page, 3)).toBe(true);
});

test('the projects move on by themselves, and stop once you take over', async ({ page }) => {
  await page.goto('/');
  await project.start(page);
  await expect.poll(() => project.front(page, 1), { timeout: 7000 }).toBe(true);
  await expect.poll(() => project.front(page, 2), { timeout: 7000 }).toBe(true);
  await page.waitForTimeout(1000);
  await page.locator('#hzb').click();
  await page.waitForTimeout(1200);
  const y = await page.evaluate(() => scrollY);
  await page.waitForTimeout(5000);
  expect(await page.evaluate(() => scrollY)).toBe(y);
});

test('a finger can swipe the projects', async ({ page, context, isMobile }) => {
  test.skip(!isMobile, 'no touch screen');
  await page.goto('/');
  await project.start(page);
  const hand = await context.newCDPSession(page);
  const { width, height } = page.viewportSize();
  const touch = (type, x) =>
    hand.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y: height * 0.45 }],
    });
  await touch('touchStart', width * 0.8);
  for (let k = 1; k <= 10; k++) await touch('touchMove', width * (0.8 - 0.05 * k));
  await touch('touchEnd');
  await expect.poll(() => project.front(page, 1)).toBe(true);
  await expect(page).toHaveURL('/');
});

test('the heading for Google and screen readers is one fixed sentence', async ({ page }) => {
  await page.goto('/');
  const h1 = page.locator('h1');
  await expect(h1).toHaveCount(1);
  const text = await h1.textContent();
  expect(text).toBe('Websites, ERP and POS systems, built by one team in Nairobi');
  await expect(page.locator('.hl')).toHaveAttribute('aria-hidden', 'true');
  await page.waitForTimeout(6000);
  expect(await h1.textContent()).toBe(text);
});

test('the turning headline is whole from the first moment', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 15; i++) {
    expect(await page.locator('#rt').innerText()).toMatch(
      /Stop\s+losing visitors\.\s+Get\s+a clear website\./,
    );
    await page.waitForTimeout(100);
  }
});

test('all four headline messages show whole words and move nothing else', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const seen = new Set();
  const heights = new Set();
  for (const words of [
    'losing visitors.',
    'losing files.',
    'counting tills.',
    'sharing passwords.',
  ]) {
    await page.waitForFunction(
      (words) =>
        document.getElementById('r1').textContent.trim() === words &&
        !document.querySelector('#rt b, #rt .cur, #rt .sel, #rt .gone'),
      words,
      { timeout: 30_000 },
    );
    const { cut, height } = await page.evaluate(() => {
      const cut = [];
      for (const id of ['r1', 'r2']) {
        const box = document.getElementById(id).getBoundingClientRect();
        const text = document.querySelector(`#${id} .ro`).getBoundingClientRect();
        if (text.top < box.top - 1 || text.bottom > box.bottom + 1) cut.push(id);
        if (text.left < 0 || text.right > innerWidth) cut.push(id + ' off screen');
      }
      return { cut, height: Math.round(document.getElementById('rt').offsetHeight) };
    });
    expect(cut, words).toEqual([]);
    seen.add(words);
    heights.add(height);
  }
  expect(seen.size).toBe(4);
  expect(heights.size).toBe(1);
});

test('there are always words on screen, from the headline to the last thing', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  for (let step = 0; step <= 6.2; step += 0.1) {
    await toMoment(page, step);
    await page.waitForTimeout(450);
    const shown = await page.evaluate(() => {
      const head = +getComputedStyle(document.getElementById('hc')).opacity;
      const cap = document.querySelector('.ocap.on');
      if (!cap) return head > 0.2 ? document.getElementById('rt').textContent.length : 0;
      if (getComputedStyle(cap).opacity !== '1') return 0;
      return cap.querySelector('h2,h3').innerText.length;
    });
    expect(shown, `words at ${step.toFixed(1)}`).toBeGreaterThan(4);
  }
});

test('nothing jumps while the page loads on a slow phone', async ({ page, context }) => {
  await page.addInitScript(() => {
    window.jump = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.jump += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const line = await context.newCDPSession(page);
  await line.send('Network.enable');
  await line.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: 200_000,
    uploadThroughput: 90_000,
  });
  await line.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/');
  await page.waitForTimeout(5000);
  expect(await page.evaluate(() => window.jump)).toBeLessThan(0.1);
});

test('the header stays in one place all the way down', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 40; i++) {
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(30);
    expect(Math.round((await page.locator('header.hd2').boundingBox()).y)).toBe(12);
  }
});

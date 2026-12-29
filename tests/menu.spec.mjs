import { expect, test } from '@playwright/test';

test('the menu pill rests on this page, glides to a link and comes back', async ({
  page,
  viewport,
}) => {
  test.skip(viewport.width < 821, 'the pill is only in the laptop menu');
  await page.goto('/work');
  const pill = page.locator('.gl');
  const over = (name) =>
    expect
      .poll(async () => {
        const a = await pill.boundingBox();
        const b = await page.locator('#nav').getByRole('link', { name, exact: true }).boundingBox();
        return Math.abs(a.x - b.x) + Math.abs(a.width - b.width);
      })
      .toBeLessThan(2);
  await over('Work');
  await page.locator('#nav').getByRole('link', { name: 'Contact', exact: true }).hover();
  await over('Contact');
  // Only one pill: the link of this page has no background of its own.
  expect(
    await page.locator('#nav [aria-current]').evaluate((a) => getComputedStyle(a).backgroundColor),
  ).toBe('rgba(0, 0, 0, 0)');
  // The call button stays in the middle of the bar.
  const bar = await page.locator('.hd2 .w').boundingBox();
  const call = await page.locator('#nav .bkc').boundingBox();
  expect(Math.abs(call.y + call.height / 2 - bar.y - bar.height / 2)).toBeLessThan(2);
  await page.mouse.move(400, 500);
  await over('Work');
});

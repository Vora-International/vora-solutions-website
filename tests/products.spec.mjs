import { readFileSync } from 'node:fs';
import { expect, go, test } from './helpers.mjs';

const products = JSON.parse(readFileSync('src/products.json', 'utf8'));

test('every product has a picture, its words and a button that opens it', async ({ page }) => {
  await go(page, 'products');
  await expect(page.locator('.pd')).toHaveCount(products.length);
  for (const product of products) {
    const block = page.locator(`#${product.id}`);
    await block.scrollIntoViewIfNeeded();
    await expect(block.getByRole('heading', { name: product.name })).toBeVisible();
    for (const words of [product.line, product.note, ...product.facts])
      await expect(block).toContainText(words);
    await expect
      .poll(() => block.locator('img').evaluate((i) => i.naturalWidth))
      .toBeGreaterThan(0);
    for (const link of await block.getByRole('link').all()) {
      await expect(link).toHaveAttribute('href', product.url);
      await expect(link).toHaveAttribute('target', '_blank');
    }
  }
});

test('the menu fits on one line at every width', async ({ page }) => {
  for (const width of [821, 860, 960, 961, 1100, 1366]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/products');
    const boxes = await page
      .locator('.hd2 nav > a')
      .evaluateAll((links) =>
        links.map((a) => a.getBoundingClientRect()).map((r) => [r.left, r.right]),
      );
    for (let i = 1; i < boxes.length; i++)
      expect(boxes[i][0], `${width}px, link ${i}`).toBeGreaterThanOrEqual(boxes[i - 1][1]);
  }
});

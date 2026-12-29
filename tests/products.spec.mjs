import { readFileSync } from 'node:fs';
import { expect, go, test } from './helpers.mjs';

const products = JSON.parse(readFileSync('src/products.json', 'utf8'));

test('every product shows a picture, its name and what it does, and opens its own page', async ({
  page,
}) => {
  for (const product of products) {
    await go(page, 'products');
    await expect(page.locator('.pd')).toHaveCount(products.length);
    const block = page.locator(`#${product.id}`);
    await expect(block.getByRole('heading', { name: product.name })).toBeVisible();
    await expect(block).toContainText(product.line);
    await expect
      .poll(() => block.locator('img').evaluate((i) => i.naturalWidth))
      .toBeGreaterThan(0);
    await block.click();
    await expect(page).toHaveURL(`/products/${product.id}`);
    const story = page.locator('.page.on');
    await expect(story.getByRole('heading', { level: 1 })).toContainText(product.name);
    await expect(story.getByRole('link', { name: `Open ${product.name}` })).toHaveAttribute(
      'href',
      product.url,
    );
  }
});

test('Products is in the footer, and in the menu on phones only', async ({ page, viewport }) => {
  await page.goto('/');
  const inMenu = page.locator('header a[href="/products"]');
  if (viewport.width > 820) await expect(inMenu).toBeHidden();
  else {
    await page.locator('#mb').click();
    await expect(inMenu).toBeVisible();
    await page.locator('#mb').click();
  }
  const footer = page.locator('footer');
  for (const product of products)
    await expect(footer.getByRole('link', { name: product.name })).toHaveAttribute(
      'href',
      `/products/${product.id}`,
    );
  await footer.locator('a[href="/products"]').click();
  await expect(page).toHaveURL('/products');
});

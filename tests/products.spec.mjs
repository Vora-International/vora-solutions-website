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
      products.length === 1 ? '/products' : product.url,
    );
  await footer.locator('a[href="/products"]').click();
  await expect(page).toHaveURL('/products');
});

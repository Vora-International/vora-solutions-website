import { readFileSync } from 'node:fs';
import { CALENDLY, PAGES, answerCookies, expect, go, test } from './helpers.mjs';

const PHONE = JSON.parse(readFileSync('src/site.config.json', 'utf8')).phone.replace(/\D/g, '');

const mail = async (page) => {
  const url = new URL(await page.locator('#bm').getAttribute('href'));
  return {
    to: url.pathname,
    subject: url.searchParams.get('subject'),
    body: url.searchParams.get('body'),
  };
};
const send = (page) => page.getByRole('button', { name: 'Send by email' }).click();

test.beforeEach(async ({ page }) => {
  await answerCookies(page);
  await page.goto('/book-a-call');
});

test('a customer sends a message', async ({ page }) => {
  await page.getByRole('radio', { name: 'Organisation' }).click();
  await page.getByRole('checkbox', { name: 'ERP system' }).click();
  await page.getByRole('textbox', { name: /^Name/ }).fill('Achieng Otieno');
  await page.getByRole('textbox', { name: /^Email/ }).fill('achieng@example.com');
  await page.getByRole('textbox', { name: 'Phone or WhatsApp' }).fill('+254 700 000 000');
  await page.getByRole('textbox', { name: 'Company or organisation' }).fill('Hill & Co');
  await page
    .getByRole('textbox', { name: 'What would you like done faster' })
    .fill('Fees are on paper.\nReports take a week.');
  await send(page);
  await expect(page.getByRole('heading', { name: 'One last step: press send' })).toBeInViewport();
  const { to, subject, body } = await mail(page);
  console.log(`\n--- email that opens ---\nTo: ${to}\nSubject: ${subject}\n\n${body}\n---`);
  expect(to).toBe('hello@vorainternational.com');
  expect(subject).toBe('Message from Achieng Otieno');
  for (const part of [
    'achieng@example.com',
    '+254 700 000 000',
    'an organisation (Hill & Co)',
    'a website, an ERP system',
    'Fees are on paper.\nReports take a week.',
  ])
    expect(body).toContain(part);
});

test('the message can go to WhatsApp instead', async ({ page, context }) => {
  await context.route(/^https:\/\/(wa\.me|api\.whatsapp\.com)/, (route) =>
    route.fulfill({ contentType: 'text/html', body: 'chat' }),
  );
  await page.getByRole('textbox', { name: /^Name/ }).fill('Sam');
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  const [chat] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Send on WhatsApp' }).click(),
  ]);
  const url = new URL(chat.url());
  expect(url.origin + url.pathname).toBe(`https://wa.me/${PHONE}`);
  expect(url.searchParams.get('text')).toContain('Name: Sam');
  await expect(page.locator('#bw')).toContainText('WhatsApp should now show');
});

test('every page has the phone number and WhatsApp', async ({ page }) => {
  for (const name of PAGES) {
    await go(page, name);
    const footer = page.locator('footer');
    await expect(footer.locator(`a[href="tel:+${PHONE}"]`)).toHaveCount(1);
    await expect(footer.locator(`a[href="https://wa.me/${PHONE}"]`)).toHaveCount(1);
    expect(await page.content()).not.toContain('{{');
  }
});

test('the message can be copied when no email app opens', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('textbox', { name: /^Name/ }).fill('Sam');
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  await send(page);
  await page.getByRole('button', { name: 'Copy the message' }).click();
  await expect(page.locator('#bs')).toContainText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Name: Sam');
});

test('copy still helps when the browser blocks the clipboard', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = () => false;
  });
  await page.getByRole('textbox', { name: /^Name/ }).fill('Sam');
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  await send(page);
  await page.getByRole('button', { name: 'Copy the message' }).click();
  await expect(page.locator('#bs')).toContainText('The message is selected');
  expect(await page.evaluate(() => getSelection().toString())).toContain('Name: Sam');
});

test('an empty form says what is missing', async ({ page }) => {
  await send(page);
  await expect(page.locator('#e1')).toHaveText('Enter your name.');
  await expect(page.locator('#e2')).toHaveText('Enter an email like name@example.com.');
  await expect(page.getByRole('textbox', { name: /^Name/ })).toBeFocused();
  await expect(page.locator('#bd')).toBeHidden();
});

test('bad details are refused, then accepted once fixed', async ({ page }) => {
  await page.getByRole('textbox', { name: /^Name/ }).fill('   ');
  await page.getByRole('textbox', { name: /^Email/ }).fill('ok@example.com');
  await send(page);
  await expect(page.locator('#e1')).toHaveText('Enter your name.');
  await page.getByRole('textbox', { name: /^Name/ }).fill('Sam');
  for (const bad of [
    '',
    ' ',
    'sam',
    'sam@',
    '@x.com',
    'a b@x.com',
    'a@x',
    'a@x.com?cc=b@y.com',
    'a@x.com,b@y.com',
  ]) {
    await page.locator('#em').evaluate((e, v) => (e.value = v), bad);
    await send(page);
    await expect(page.locator('#e2'), bad).toHaveText(/Enter an email/);
    await expect(page.locator('#bd')).toBeHidden();
  }
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  await send(page);
  await expect(page.locator('#bd')).toBeVisible();
  await expect(page.locator('#e1, #e2')).toHaveText(['', '']);
});

test('nobody can break the form with code, emoji or a very long text', async ({ page }) => {
  const nasty = `<img src=x onerror="window.hacked=1"><script>window.hacked=1</script> 😀 \ud800 & ? # %`;
  await page.getByRole('textbox', { name: /^Name/ }).fill(nasty.slice(0, 100));
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  await page.locator('#ms').evaluate((e, v) => (e.value = v), nasty + 'x'.repeat(20000));
  for (let i = 0; i < 5; i++) await send(page);
  await expect(page.locator('#bd')).toHaveCount(1);
  await expect(page.locator('#bd')).toBeVisible();
  expect(await page.locator('#bt img, #bt script').count()).toBe(0);
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('textbox', { name: 'What would you like done faster' }).fill('');
  await page
    .getByRole('textbox', { name: 'What would you like done faster' })
    .pressSequentially('a'.repeat(10));
  await expect(page.locator('#bd')).toBeHidden();
});

test('with nothing ticked the request still makes sense', async ({ page }) => {
  await page.getByRole('checkbox', { name: 'Website' }).click();
  await expect(page.locator('#sn')).toContainText('some advice');
  await page.getByRole('textbox', { name: /^Name/ }).fill('Sam');
  await page.getByRole('textbox', { name: /^Email/ }).fill('sam@example.com');
  await send(page);
  expect((await mail(page)).body).toContain('I need: some advice');
});

test('project tracking handles nothing, nonsense and the sample', async ({ page }) => {
  await go(page, 'track');
  const show = page.getByRole('button', { name: 'Show progress' });
  await show.click();
  await expect(page.locator('#te')).not.toBeEmpty();
  await page.locator('#tc').fill('<b>nope</b>');
  await show.click();
  await expect(page.locator('#te')).not.toBeEmpty();
  await expect(page.locator('#tr')).toBeHidden();
  await page.getByRole('button', { name: 'See a sample project' }).click();
  await expect(page.locator('#tr')).toBeVisible();
});

test('invoices handle nothing, nonsense and the sample', async ({ page }) => {
  await go(page, 'invoices');
  const show = page.getByRole('button', { name: 'Show invoice' });
  await show.click();
  await expect(page.locator('#ve')).toHaveText('Enter your invoice number.');
  await page.locator('#vc').fill('<img src=x>');
  await show.click();
  await expect(page.locator('#ve')).toContainText('We could not find <IMG SRC=X>');
  await expect(page.locator('#vr')).toBeHidden();
  await page.getByRole('button', { name: 'See a sample invoice' }).click();
  await expect(page.locator('#vr')).toBeVisible();
  await expect(page.locator('#ve')).toBeEmpty();
});

test('the header button stays readable on its own page', async ({ page }) => {
  await go(page, 'contact');
  const button = page.locator('header .bkc');
  const [text, background] = await button.evaluate((e) => {
    const style = getComputedStyle(e);
    return [style.color, style.backgroundImage + style.backgroundColor];
  });
  expect(text).toBe('rgb(255, 255, 255)');
  expect(background).not.toContain('rgb(245, 243, 239)');
});

test('every call button on every page opens Calendly', async ({ page }) => {
  for (const name of PAGES) {
    await go(page, name);
    const buttons = page.locator('.bkc, #mc, .cll a');
    expect(await buttons.count()).toBeGreaterThan(2);
    for (const button of await buttons.all()) {
      await expect(button).toHaveAttribute('href', CALENDLY);
      await expect(button).toHaveAttribute('target', '_blank');
    }
  }
});

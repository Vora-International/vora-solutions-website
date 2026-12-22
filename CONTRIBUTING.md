# Contributing

1. Make a branch from `main`.
2. Make one change at a time.
3. Run `npm run format` and `npm test`.
4. Open a pull request. Say what a visitor will notice.

## Add a page

1. Create `src/pages/my-page.html` with one outer element: `<div class="page on" data-page="my-page">`.
2. Add its address, title and description to `src/pages.json`.
3. Link to it by its address, such as `href="/my-page"`.
4. Run `npm run build`. It reports links that lead nowhere and titles that are used twice.

## Rules

- **Class names.** All pages share one stylesheet. Search `src/styles/site.css` before adding a name.
- **Pictures.** Use WebP in `public/img/`. For pictures wider than 800 px, add a 640 px copy that ends in `-640.webp`. Hide names, amounts and account numbers in client screenshots. Record where a photo came from in `docs/credits.md`.
- **Movement.** Everything that moves must stop for `prefers-reduced-motion`.
- **Words.** Short sentences and plain words. Never invent results, reviews or clients.
- **Tests.** When a test fails, fix the site. Change the test only when the test itself is wrong, and say why.

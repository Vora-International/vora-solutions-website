<div align="center">

<img src="public/favicon.svg" width="56" alt="" />

# Vora International website

Websites, ERP, POS and everything between them.

[![Checks](https://github.com/Vora-International/vora-solutions-website/actions/workflows/ci.yml/badge.svg)](https://github.com/Vora-International/vora-solutions-website/actions/workflows/ci.yml)

<img src="docs/home.png" width="860" alt="The home page: a headline that types itself, with the logos of the tools it talks about" />

</div>

## Start

You need Node 20 or newer.

```sh
git clone https://github.com/Vora-International/vora-solutions-website.git
cd vora-solutions-website
npm install
npm start
```

Open <http://localhost:4173>. After an edit, stop the server and run `npm start` again.

## What is inside

- **Plain HTML, CSS and JavaScript.** No framework. A short build script joins the parts and makes them small.
- **A real address for each of the 35 pages.** Every page has its own title, description and structured data.
- **Ready for search and AI tools.** The build writes the sitemap, the robots file and `llms.txt`.
- **Works offline.** After one full visit, every page and picture opens without a connection.
- **Works without JavaScript.** The pages can still be read.
- **Respects the visitor.** Animations stop for people who ask for less motion. Menus and forms work by keyboard.
- **Private by default.** Google Analytics loads only after a visitor says yes, and only when an id is set.

<img src="docs/services.png" width="860" alt="The scrolling services section: the words We build websites, shops and apps inside a browser window" />

## Structure

```text
├── src/
│   ├── layout.html        The document around every page
│   ├── pages.json         Address, title and description of each page
│   ├── products.json      The products on /products
│   ├── site.config.json   Domain, email, phone, Analytics and Search Console
│   ├── pages/             One file per page
│   ├── partials/          Header and footer
│   ├── scripts/
│   │   ├── site.js        Navigation, movement and forms
│   │   └── sw.js          Offline support
│   └── styles/site.css    All styles
├── public/                Fonts, pictures and icons, copied as they are
├── scripts/               Build, local server and link checker
├── tests/                 Browser tests, written as customer visits
├── docs/                  Notes and picture sources
└── .github/workflows/     Checks that run on every push
```

To add a product, add an entry to `src/products.json`, its own page `src/pages/product-<id>.html` (with an entry in `src/pages.json`) and two pictures in `public/img/`: `name.webp` (2060 × 1287) and `name-phone.webp` (858 × 1232).

`npm run build` joins these into `dist/`. It stops with an error if a link or picture points at nothing.

## Commands

| Command               | What it does                                |
| --------------------- | ------------------------------------------- |
| `npm start`           | Build and open a local server               |
| `npm run build`       | Build the site into `dist/`                 |
| `npm test`            | Run every browser test at four screen sizes |
| `npm run check:links` | Open every outside link once                |
| `npm run format`      | Tidy the code                               |

## Tests

The tests open the built site in Chromium and use it the way a customer does, at 1280, 870, 375 and 320 pixels wide.

| File                     | What it tries                                                                  |
| ------------------------ | ------------------------------------------------------------------------------ |
| `tests/clicks.spec.mjs`  | Every link, button and service, the back button, cookies                       |
| `tests/booking.spec.mjs` | Booking, tracking and invoices with good, empty, wrong and hostile input       |
| `tests/network.spec.mjs` | Offline, a slow connection, failed files, no JavaScript, wrong addresses       |
| `tests/search.spec.mjs`  | Titles, structured data, sitemap, analytics consent                            |
| `tests/motion.spec.mjs`  | The typed headline, the scrolling section, the menu, keyboard use, less motion |

Install the browser once, then run them:

```sh
npx playwright install chromium
npm test
```

One size only: `npm test -- --project=phone`

## Put it online

`vercel.json` holds the build command, output folder and security headers. Import the repository in Vercel and deploy. Any other static host can serve `dist/`, but the headers must be set there too.

## Not connected yet

- **Booking.** The form opens a ready-written email. It does not check a calendar.
- **Project tracking and invoices.** Both show a labelled sample. They need a back end.
- **Visit counting.** Add the Google Analytics id in `src/site.config.json`. See [docs/search-setup.md](docs/search-setup.md).

See [docs/open-items.md](docs/open-items.md) for the full list.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Report security problems as described in [SECURITY.md](SECURITY.md).

## Licence

The code and content belong to Vora International. See [LICENSE](LICENSE). Fonts, photos and logos keep their own terms, listed in [docs/credits.md](docs/credits.md).

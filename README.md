<div align="center">

<img src="public/favicon.svg" width="56" alt="" />

# Vora Solutions website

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

- **Plain HTML, CSS and JavaScript.** No framework. The build script uses only Node.
- **33 pages in one document.** Moving between pages needs no new download.
- **Works offline.** After one full visit, every page and picture opens without a connection.
- **Works without JavaScript.** The pages can still be read.
- **Respects the visitor.** Animations stop for people who ask for less motion. Menus and forms work by keyboard.
- **No trackers.** Nothing is loaded from other companies.

<img src="docs/services.png" width="860" alt="The scrolling services section: the words We build websites, shops and apps inside a browser window" />

## Structure

```text
├── src/
│   ├── layout.html        The document around every page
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
- **Visit counting.** The cookie choice is saved, but no analytics tool is installed.

See [docs/open-items.md](docs/open-items.md) for the full list.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Report security problems as described in [SECURITY.md](SECURITY.md).

## Licence

The code and content belong to Vora Solutions. See [LICENSE](LICENSE). Fonts, photos and logos keep their own terms, listed in [docs/credits.md](docs/credits.md).

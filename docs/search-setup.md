# Search setup

## Google Search Console

1. Add `vorainternational.com` as a **Domain** property and confirm it with a DNS record.
2. Under **Sitemaps**, submit `https://vorainternational.com/sitemap.xml`.
3. Under **URL inspection**, ask for indexing of the home page, `/services` and `/work`.

If you use a **URL prefix** property instead, put its HTML tag code in `searchConsoleToken` in `src/site.config.json`.

## Bing Webmaster Tools

Import the site from Search Console. Bing also feeds several AI assistants.

## Google Analytics

Put the measurement id (`G-…`) in `googleAnalyticsId` in `src/site.config.json`. It loads only after a visitor says yes. A sent booking request is counted as `generate_lead`.

## Google Business Profile

When the profile is live, add its public link to `profiles` in `src/site.config.json`. Do the same for LinkedIn and other official pages. Search engines use these links to connect the website with the company.

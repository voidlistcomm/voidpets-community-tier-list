# SEO setup — Voidpets Field Guide

Live URL: https://voidpets-community-tier-list-woad.vercel.app/

## Already done in code (local, not yet pushed)

- `index.html` — title "Voidpet Dungeon Tier List — Community Tier List & Field Guide",
  meta description (60 Voidpets, 6 Higher Forms, 120 Dungeon items), keywords,
  `robots: index, follow`, canonical URL, Open Graph + Twitter card tags,
  JSON-LD `WebSite` + `FAQPage` (Higher Forms / voting / item scope — all true),
  and a `<noscript>` block listing every pet and item by rarity so crawlers
  see the roster even before the JavaScript runs.
- `public/robots.txt` — allows all crawlers, points to the sitemap.
- `public/sitemap.xml` — homepage only. The site is a single-page app with
  **no per-entry routes** (tabs and entry modals are React state, not URLs),
  so there are no per-pet/per-item URLs to list. Do not invent any.

## Remaining step — ONLY the user can do this (needs voidlistcomm@gmail.com)

An agent cannot do this step: Google Search Console requires a human-signed-in
Google account to prove ownership of the site.

1. Go to https://search.google.com/search-console — sign in as **voidlistcomm@gmail.com**.
2. Click **Add property** → choose **URL prefix** → enter
   `https://voidpets-community-tier-list-woad.vercel.app/` → Continue.
3. Verify ownership — pick the **HTML tag** method. Google will show a meta tag
   like:
   `<meta name="google-site-verification" content="AbCdEfGh1234567890" />`
4. Copy the `content="..."` value, and tell Muse (or edit `index.html` directly):
   in the `<head>` there is a commented-out placeholder
   `<meta name="google-site-verification" content="VERIFICATION_CODE" />` —
   replace `VERIFICATION_CODE` with the real value and uncomment the line.
   Then push, wait for Vercel to redeploy, and click **Verify** in Search Console.
   (Alternative: the HTML *file* method works too — download Google's file,
   put it in `public/`, push, then Verify. Either method is fine; only one is needed.)
5. Once verified, in Search Console go to **Sitemaps** → submit
   `https://voidpets-community-tier-list-woad.vercel.app/sitemap.xml`
6. Then use **URL Inspection** → enter the homepage → **Request indexing**.

## What to expect

- Indexing usually takes a few days after the sitemap is submitted.
- Ranking for "Voidpet Dungeon tier list" should be achievable — it is a niche
  query with little competition — but it takes days to weeks, and depends on
  people clicking the result.
- If the site is not found in Google at all after a week, check Search Console's
  Coverage report for crawl errors.

## Future improvement (not required)

The app is client-rendered: Google can run the JavaScript and index the content,
but it does so slowly, and only the homepage URL exists. Per-entry shareable
URLs (e.g. `?pet=down-bad`) with server-side or pre-rendered content would let
Google index individual pets/items and rank for searches like "Down Bad Higher
Form" — that is routing/architecture work, not done here.

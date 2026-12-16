# Obama Eats

Every known meal Barack Obama ate as president, from the inaugural luncheon on 20 January 2009 to his last day in office. Each meal is listed only when a published source records it, and every entry links to its sources.

## Running it

```bash
npm install
npm run dev
```

`npm run build` builds the site, then prerenders a real page for the grid, the map and every meal (`scripts/prerender.mjs`), plus `sitemap.xml` and `404.html`, so each meal has its own address at `/meal/<date>-<venue>/` that search engines can read and that shows a preview when shared.

Live at https://obamaeats.com (Cloudflare Pages; every push to `main` deploys).

## Data

- `src/data/meals.json`: one entry per meal, with date, meal type, venue, place, what he ordered, who was there, sources, a photo with its credit, and for restaurants whether they are still open.
- `src/data/days.json`: where he was on each day abroad. Any day not listed was spent in the United States.
- `src/data/places.json`: a map position for each place, from OpenStreetMap. `"precise": false` means only the city was found.
- `public/photos`: small copies of each meal's photo. The original and its licence are linked from the meal's page. Most are official White House photographs (public domain); the rest are freely licensed Wikimedia Commons images, credited on each page.

## Scripts

- `python3 -I scripts/merge_meals.py file.json ...` checks researched meals and merges them without duplicates.
- `python3 -I scripts/fetch_photos.py` copies new photos into `public/photos`.
- `python3 -I scripts/apply_research.py photos|ordered file.json` fills empty photo or ordered fields from research keyed `date|venue`.
- `python3 -I scripts/geocode.py` finds map positions for new places.
- `scripts/make_art.sh` redraws the link-preview image and icons from `art/`.

Obama Eats is an independent record and is not connected to Barack Obama or the Obama Foundation.

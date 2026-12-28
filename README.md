# Obama Eats

Every known meal Barack Obama ate as president, from the inaugural luncheon on 20 January 2009 to his last day in office. Each meal is listed only when a published source records it, and every entry links to its sources.

## Running it

```bash
npm install
npm run dev
```

`npm run build` builds the site, then prerenders a real page for the grid, the map and every meal (`scripts/prerender.mjs`), plus `sitemap.xml` and `404.html`, so each meal has its own address at `/meal/<date>-<venue>/` that search engines can read and that shows a preview when shared.

Live at https://obamaeats.com (Cloudflare Pages; every push to `main` deploys).

## The iPhone app

The app is this same site, built with `vite build --mode app` and put inside an iPhone app by [Capacitor](https://capacitorjs.com). `__APP__` is true in that build and false on the website, which drops the app's code. What only the app has is in `src/app`.

- `npm run ios` builds the app's files into `dist-app` and copies them into the Xcode project in `ios/`. Run it before every Xcode build, so new meals are included.
- Photos go in as WebP, and only those whose credit names a free licence (`scripts/app-photos.mjs`).
- `npm run build && npm run build:app && npm run test:app` checks both at iPhone size. It needs Google Chrome.
- `public/app-config.json` on the live site tells the app which map and place-search service to use.
- `.github/workflows/ios.yml` builds the app on GitHub's Macs, runs it in the iPhone simulator and keeps screenshots. It signs nothing. Never commit certificates, keys or profiles.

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

Obama Eats is an independent record and is not connected to Barack Obama or the Obama Foundation.

### Restaurant and city data

The restaurant directory uses the same venue and city key as visited places. Review venue changes against existing bookmarks before renaming them. Coordinates in `src/data/places.json` include address and venue matches from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), plus corrections using venue listings. They are approximate and may describe a building or shared site. The Moscow Carlton entry belongs to Russia. Local city centres in `src/data/centres.json` use [GeoNames cities1000](https://download.geonames.org/export/dump/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), matched by city name and proximity to a recorded visit. Unknown locations use the existing place search.

Run `node scripts/check-links.mjs --validate-only` to check URL syntax. The monthly link workflow also contacts the sites, flags 404/410 responses and lists inaccessible links for review. A blocked request does not prove that a historical source disappeared.

### iPhone features

`npm run ios` also generates TodayWidget/Meals.json from the same day selection as the app. Commit the refreshed file when the meals change. For a signed build, select the same team for App and TodayWidget and provision com.obamaeats.app.today. Enable iCloud Key-value storage on the app ID and refresh its profile. On two signed-in devices, enable sync under More, change a bookmark and use Sync now after propagation. Each of the three collections syncs independently with last-write-wins after the initial merge. Notes and visit photos stay local. Verify the widget in both sizes and after a date change. Unsigned simulator builds cannot verify iCloud account propagation.

### Website counters and book waitlist

Production Pages Functions use the Cloudflare D1 database `obama-eats-site`. The schema is in `scripts/site.sql`. Run the web build before bundling Functions so the restaurant allowlist exists. Preview deployments have no production database access.

In D1 Console, run these queries for daily UTC action totals and list size. A website click can lead to a reservation page but cannot confirm a booking. Repeat actions count. Birthday searches count form submissions, excluding visits directly to results.

```sql
SELECT day, event, restaurant, clicks FROM daily_events ORDER BY day DESC, clicks DESC;
SELECT COUNT(*) AS waiting FROM book_waitlist;
```

Keep addresses private. Handle opt-outs from support by deleting the matching email from `book_waitlist`. Send only the requested book availability announcement, include an opt-out and delete the list after sending or cancellation. The form sends no automatic mail.

# Obama Eats

Every known meal Barack Obama ate as president, from the inaugural luncheon on 20 January 2009 to his last day in office. Each meal is listed only when a published source records it, and every entry links to its sources.

## Running it

```bash
npm install
npm run dev
```

## Data

- `src/data/meals.json`: one entry per meal, with date, meal type, venue, place, what he ordered, who was there, sources, a photo with its credit, and for restaurants whether they are still open.
- `src/data/days.json`: where he was on each day abroad. Any day not listed was spent in the United States.
- `public/photos`: small copies of each meal's photo. The original and its licence are linked from the meal's page. Most are official White House photographs (public domain); the rest are freely licensed Wikimedia Commons images, credited on each page.

## Scripts

- `python3 -I scripts/merge_meals.py file.json ...` checks researched meals and merges them without duplicates.
- `python3 -I scripts/fetch_photos.py` copies new photos into `public/photos`.

Obama Eats is an independent record and is not connected to Barack Obama or the Obama Foundation.

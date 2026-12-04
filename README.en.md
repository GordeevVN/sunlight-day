# Where it gets dark — daylight on a globe

[Русский](README.md) · **English**

A small local website: pick a city (by search or by clicking the 3D globe), scroll through
the year and see when it gets dark and light on that day and how long the daylight lasts —
plus a year-long chart, a year animation and a two-city comparison.

All calculations run in the browser with NOAA formulas. No server is needed: `index.html`
works when opened directly from the file manager.

**Live version:** https://gordeevvn.github.io/sunlight-day/

## How to open

1. Open `index.html` in a browser (double-click, or “Open with → Chrome”).
2. Or start a local server: `npm run serve` and go to http://localhost:5173/.

The internet is only needed for the extra city search via Open-Meteo Geocoding. Without a
network, search still works over the built-in database of 34,215 cities (GeoNames), and the
globe and all calculations work fully offline.

## What the numbers mean

- **Gets dark / Gets light** — the end and the beginning of civil twilight, i.e. the moment
  when the Sun is 6° below the horizon (and back). This is not sunset: it is still visibly
  light after sunset.
- **Daylight length** — from sunrise to sunset (Sun on the horizon).
- **Light time (with twilight)** — from the start of civil twilight to its end.
- **Solar noon** — the moment of the Sun’s highest position and that altitude in degrees.
- **Change per day** — how much longer or shorter the day is compared with yesterday.
- All times are shown **in your time zone** (taken from the system), not the city’s.
  If the city is in another hemisphere, sunrise may appear “in the evening” by your clock —
  that is expected.

Polar day and polar night are handled separately: instead of a time the state is shown
(“polar day”, “polar night”), and if twilight does not occur at all, the card says so.

## Controls

| Action | What it does |
| --- | --- |
| Search at the top of the panel | Find a city by name (Russian/English) among 34k cities, pick from the suggestions |
| Click on the globe | Choose the nearest city (within 300 km) or a point with coordinates (in comparison mode — the active slot A or B) |
| Wheel / drag | Zoom and rotate the globe |
| Day slider / ← → keys | Switch the day of the year |
| Time-of-day slider | Moves the terminator and the twilight band: see where on Earth it is day, night, dawn or dusk |
| ▶ / Space | “Live through a year” animation |
| Chart | Drag along it to change the date; hover for a daylight tooltip |
| “Compare with another city” | A second city B and the difference with A for every row |
| “Now” | Return to today’s date and the current time |
| ☾ / ☀ | Dark and light themes (remembered) |
| RU / EN | Interface language: Russian and English (remembered) |

In comparison mode the active slot is highlighted by the card border — a click on the globe
places the point exactly into it.

### Click snapping to a city

A click on the globe looks up the nearest city in the database. If it is closer than 300 km,
the city itself is selected (labelled “nearest city, N km from the click”), and the search
field and the card update. Beyond 300 km a point with coordinates is used, but the label
still shows the nearest city and the distance to it.

### Interface language

The site is bilingual: Russian and English. The `RU / EN` button in the top-right corner
switches the language on the fly, without a reload. The choice is stored in `localStorage`,
and on the first visit the language is detected from the browser (Russian browser → RU,
everything else → EN). You can also force it with a link: `?lang=ru` or `?lang=en`.

City names are stored in the database in both variants, country names come from the built-in
`Intl.DisplayNames`, so switching updates the cards, the globe labels, the chart, the month
names and the date formats.

### Globe lighting

The Sun and the Moon are not drawn on the scene — the globe shows only their effect: the lit
day side, the night side, the terminator and the band of civil twilight. The Sun position is
computed with NOAA formulas and recalculated while the time slider moves or the year
animation runs.

## Accuracy

The NOAA formulas are implemented (solar declination, equation of time, hour angle).
Cross-checked against api.sunrise-sunset.org (`npm run check`):

| Place | Date | Difference |
| --- | --- | --- |
| Moscow | 2026-11-13 | sunrise +1 min, sunset 0, twilight 0 |
| Murmansk (polar night) | 2026-12-21 | twilight 0 min |
| Tromsø (polar day) | 2026-06-21 | state matches |
| Sydney | 2026-11-13 | day length 13.83 h vs 13.82 h |

The error is about ±1–2 minutes, caused by approximations in the NOAA formulas themselves.
Refraction and the Sun’s apparent radius are taken into account (the standard −0.833° for
sunrise/sunset).

## Development

```bash
npm install        # once
npm run build      # src/* -> app.js (minified bundle)
npm run watch      # rebuild on changes
npm run serve      # static server on http://localhost:5173/
npm run check      # compare calculations with reference values
```

After editing `src/`, `style.css` or `index.html` always rebuild `app.js`: `index.html`
loads the bundle, not the sources.

### Structure

```
index.html        page markup
style.css         themes and layout
app.js            built bundle (generated, do not edit by hand)
src/main.js       app state, UI, search, cards, animation
src/i18n.js       ru/en dictionaries and the t() translation helper
src/globe.js      three.js: scene, Earth texture, terminator, markers, clicks, camera flights
src/astro.js      solar calculations (NOAA)
src/chart.js      year-long SVG daylight chart
src/geo.js        coordinate conversions and formatting
src/cities.js     built-in city list
tools/serve.mjs   local static server
tools/check.mjs   reference comparison
build.mjs         esbuild configuration
```

The Earth texture is drawn in the browser on a 4096×2048 canvas from `world-atlas`
(110m country map, `geoEquirectangular` projection via `d3-geo`) — so there is no seam at the
date line and no external images are needed.

## Data and licenses

- The site code is MIT, see `LICENSE`.
- The city database is [GeoNames](https://www.geonames.org/), licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Names and coordinates of
  34,215 cities were exported from GeoNames and are stored in `src/city-db.js`.
- Country outlines are [Natural Earth](https://www.naturalearthdata.com/) (public domain),
  via the `world-atlas` package.
- [three.js](https://threejs.org/) — MIT; `d3-geo` and `topojson-client` — ISC.

## Publishing to GitHub Pages

The site is already published: https://gordeevvn.github.io/sunlight-day/
(repository https://github.com/GordeevVN/sunlight-day, branch `main`, root).

The site is static and the built `app.js` is committed, so Pages serves the files directly —
no server-side build is required. To update the site, just push to `main`:

```bash
git add .
git commit -m "what changed"
git push
```

Pages rebuilds automatically within a minute. Setup (if it ever needs to be redone):
**Settings → Pages → Source: Deploy from a branch → main / (root)**.

`node_modules` is not needed in the repository — it is excluded by `.gitignore`:

```
node_modules/
.playwright-mcp/
*.log
```

The site lives in a subfolder (`/<repo>/`), but all paths in `index.html` are relative, so
nothing has to be changed.

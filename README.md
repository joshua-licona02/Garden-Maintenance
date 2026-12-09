# Homestead Planner

A local-first garden, laying-hen and property-layout planner, built as an installable web app (PWA). No backend or build step is needed to use it.

## Run

- **Modular version:** serve the folder with `python serve.py` (a no-cache dev server) and open `http://localhost:8765/index.html`. A service worker caches the app for offline use.
- **Single-file version:** `homestead-planner-standalone.html`. Regenerate it after any source change with `python build-standalone.py`; it inlines `styles.css`, `app.css` and `js/*.js`.
- **Install:** open the served app in a phone or desktop browser and use "Add to Home Screen" / "Install".

A new plan starts empty and is built from your guided-setup answers.

## Features

- Guided setup: location, household, planting area, sunlight, crops and hens
- Frost dates calculated from 10 years of weather history at your location (editable)
- **Home:** frost warning from the 7-day forecast, season context, task checklist, plan dashboard and charts
- **Garden:** visual bed planner with a month picker, plant bubbles per bed, add/move plants
- **Season:** frost-aware timeline (start indoors, growing, harvest) for every plant in your plan
- **Plants:** plant library; a plant sheet with planting-date finder, neighbours (companion graph), distances, care and notes; pest, disease and growing-problem library
- **Layout:** property map and designer, tree detection from satellite imagery, building tracing, sun and shadow simulation with a whole-year shade map and placement advice
- Laying-hen flock, coop and run sizing
- Light and dark themes, CSV export, JSON plan import/export and an activity log

## External services

Used from the browser, mostly when you press a button: OpenStreetMap (Nominatim, Overpass, tiles), Zippopotam.us, PHZM hardiness zones, Open-Meteo, Esri World Imagery, and the jsDelivr CDN for Leaflet and Chart.js.

## Limitations

- Frost dates, crop yields, companion lists and pest guidance are general estimates; check local cooperative-extension guidance.
- Detected trees and their heights are approximations. Correct them for accurate shade.
- Plans are stored in this browser's local storage. Export a plan to back it up.

## Toward the App Store

The app is structured to wrap with [Capacitor](https://capacitorjs.com/) (native iOS/Android shell around this web app). Building and submitting an iOS app requires macOS with Xcode and an Apple Developer account; from Windows, use a cloud Mac build service (for example GitHub Actions macOS runners, Codemagic or Ionic Appflow). Before submitting, add accounts/sync if you want data to follow users across devices, a privacy policy, and store screenshots.

## Learn the code

[`docs/CODE-GUIDE.md`](docs/CODE-GUIDE.md) is a lesson-by-lesson guide to how the app is built: what each file does, how data flows, and step-by-step recipes for common edits. Run `python tools/check.py` before committing to catch silent wiring mistakes.

## Help inside the app

The **?** button in the app bar opens Help and a guided tour of every screen.

## Source layout

Scripts use the `window.APP` namespace (no modules). Load order is defined at the bottom of `index.html`. `styles.css` holds the original component styles; `app.css` holds the theme tokens, app shell and mobile-style views. Plant knowledge lives in `js/03-plants.js`, season logic in `js/04-season.js` and the app shell views in `js/09-app.js`.

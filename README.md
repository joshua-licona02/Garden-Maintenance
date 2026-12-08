# Homestead Planner

A local-first garden, laying-hen and property-layout planner. No backend or build step is needed to use it.

## Run

- **Modular version:** serve the folder (`python -m http.server 8765`, then open `http://localhost:8765/index.html`).
- **Single-file version:** `homestead-planner-standalone.html`. Regenerate it after any source change with `python build-standalone.py`; it inlines `styles.css` and `js/*.js`.

A new plan starts empty and is built from your guided-setup answers.

## Features

- Guided setup: location, household, planting area, sunlight, crops and hens
- Frost dates calculated from 10 years of weather history at your location (editable)
- Crop quantities, bed assignments, rotation warnings, planting calendar and harvest log
- Dashboard with charts, upcoming tasks and shade watch
- Property map and layout designer, with tree detection from satellite imagery and building tracing
- Sun and shadow simulation: time of day, whole-year shade map, monthly sun per bed, crop-fit and placement advice
- Laying-hen flock, coop and run sizing
- CSV export, JSON plan import/export and an audit log

## External services

Used from the browser, mostly when you press a button: OpenStreetMap (Nominatim, Overpass, tiles), Zippopotam.us, PHZM hardiness zones, Open-Meteo, Esri World Imagery, and the jsDelivr CDN for Leaflet and Chart.js.

## Limitations

- Frost dates, crop yields and poultry figures are estimates; check local cooperative-extension guidance.
- Detected trees and their heights are approximations. Correct them for accurate shade.
- Shadows assume flat ground.
- Plans are stored in this browser's local storage. Export a plan to back it up.

## Source layout

Scripts use the `window.APP` namespace (no modules). Load order is defined at the bottom of `index.html`.

# Homestead Planner: Code Guide

A lesson-by-lesson tour of how this app is built, written so you can read it, change it and take it over.

**Who this is for:** you know the basics of programming (variables, functions, objects, arrays, `if`/loops) and have seen HTML, CSS and a little JavaScript. You do **not** need to know any framework. This app deliberately uses none.

**How to use it:** read Lessons 1–5 once, front to back; they give you the mental model. Then use Lessons 6–14 as a reference when you want to change something, and jump to **Lesson 15 (Recipes)** when you have a specific edit in mind. Lesson 17 has practice exercises.

> Tip: keep the app open (`python serve.py`, then `http://localhost:8765`) next to your editor, and keep the browser's DevTools console open (F12). Almost everything in this guide can be poked at from the console. See Lesson 16.

---

## Contents

1. [The big picture](#lesson-1-the-big-picture)
2. [The project folder, file by file](#lesson-2-the-project-folder-file-by-file)
3. [How the browser loads the app (and the `APP` pattern)](#lesson-3-how-the-browser-loads-the-app)
4. [State: where the app's data lives](#lesson-4-state)
5. [The main loop: capture → generate → render](#lesson-5-the-main-loop)
6. [The data layer: crops and plant knowledge](#lesson-6-the-data-layer)
7. [The model: turning inputs into a plan](#lesson-7-the-model)
8. [The controller: `99-controller.js`](#lesson-8-the-controller)
9. [Rendering: DOM helpers, views, tables, charts](#lesson-9-rendering)
10. [The app shell: `09-app.js` and `09-help.js`](#lesson-10-the-app-shell)
11. [Climate, season and roadmap logic](#lesson-11-climate-season-and-roadmap)
12. [Layout, sun and shadows, trees and the map](#lesson-12-layout-sun-and-shadows-trees-and-the-map)
13. [Styling: `styles.css`, `app.css`, themes](#lesson-13-styling)
14. [Saving, exporting and the installable app (PWA)](#lesson-14-saving-exporting-and-the-installable-app)
15. [Recipes: how do I…?](#lesson-15-recipes)
16. [Debugging toolbox](#lesson-16-debugging-toolbox)
17. [Practice exercises](#lesson-17-practice-exercises)
18. [Known rough edges and where to improve](#lesson-18-known-rough-edges)
19. [Glossary](#lesson-19-glossary)
20. [Appendix: function index by file](#appendix-function-index-by-file)

---

## Lesson 1: The big picture

### What the app is

A **single-page web app** with no server of its own. Everything runs in the user's browser:

- The user's data (a "plan") is saved in the browser's `localStorage`.
- The app calls a few free public web services for weather, maps and imagery, straight from the browser.
- There is **no framework** (no React, no Vue), **no build step** and **no database**. You edit a file, refresh the page, and you see the change.

That is a big advantage for learning: there is no hidden machinery between the code you read and what runs.

### The one idea that explains the whole app

```text
        ┌────────────────────────── user does something ──────────────────────────┐
        ▼                                                                         │
  1. CAPTURE            2. GENERATE                    3. RENDER                  │
  read form fields  →   APP.model.buildPlan(inputs) →  write HTML into the page ──┘
  into APP.state        APP.analytics.evaluate(...)     and draw charts / map
  .inputs               result goes in APP.state.results
                        and the inputs are saved to localStorage
```

- **Inputs** (what the user told us) live in `APP.state.inputs`.
- A **plan** (the calculated answer) lives in `APP.state.results`. It is *always recomputable* from the inputs.
- The screen is a *picture of the state*. When the state changes we regenerate and repaint.

If you remember only one thing: **change the state, then call the function that re-renders.**

### The five jobs, and who does each

| Job | Where it lives |
|---|---|
| Hold the data | `js/00-core.js` (`APP.state`) |
| Know about plants, pests, climate | `js/03-data.js`, `js/03-plants.js`, `js/04-climate.js` |
| Do the maths (quantities, dates, shade) | `js/05-model.js`, `js/04-season.js`, `js/04-sun.js`, `js/06-analytics.js` |
| Turn results into HTML/charts | `js/08-tables.js`, `js/09-views.js`, `js/07-charts.js`, `js/09-app.js` |
| React to the user (clicks, typing) and tie it together | `js/99-controller.js` (+ `09-app.js`, `09-help.js`) |

---

## Lesson 2: The project folder, file by file

```text
homestead-planner/
├── index.html                      the page: every screen's markup + the <script> list
├── styles.css                      original component styles (dark-first, layered over time)
├── app.css                         theme tokens (light/dark), app shell, mobile-style views
├── manifest.json                   "install this as an app" description (name, icons, colors)
├── sw.js                           service worker: offline support
├── serve.py                        tiny local web server that disables caching (development)
├── build-standalone.py             bundles everything into one HTML file
├── homestead-planner-standalone.html   (generated) the single-file version
├── app-icon.svg, icons/*.png       icons
├── README.md                       short overview
├── docs/CODE-GUIDE.md              this file
├── tools/check.py                  static sanity checker (run before committing)
└── js/
    ├── 00-core.js      APP namespace, config, the state object, logging
    ├── 01-dom.js       DOM helpers + element registry + the Leaflet map renderer
    ├── 02-utils.js     small pure helper functions (dates, math, escaping, CSV)
    ├── 03-data.js      the crop catalog (25 crops)
    ├── 03-plants.js    emoji, neighbours, spacing, pests/diseases library
    ├── 04-climate.js   web-service calls: ZIP→place, hardiness zone, weather, frost dates
    ├── 04-grow-guide.js  care guide, companions, soil pH, flowers, task generator
    ├── 04-sun.js       the sun and shadow engine (pure maths)
    ├── 04-trees.js     finds trees/buildings from satellite imagery + OpenStreetMap
    ├── 04-layout.js    layout object types + drawing the property canvas
    ├── 04-season.js    planting phases, planting window, roadmap, Gantt, month detail
    ├── 05-model.js     THE model: crop quantities, bed assignment, flock, buildPlan()
    ├── 06-analytics.js findings & warnings ("evaluate"), month counts
    ├── 07-charts.js    Chart.js configurations + dark/light theming of charts
    ├── 08-tables.js    HTML tables for the plan, calendar, flock, harvests, CSV rows
    ├── 09-views.js     reusable HTML snippets (KPI cards, findings, year panels…)
    ├── 09-app.js       app shell: theme, bottom sheets, Home, bed planner, plant sheet…
    ├── 09-help.js      Help sheet and guided tour
    ├── 10-storage.js   save/load the plan in localStorage
    └── 99-controller.js  the conductor: init, event wiring, generate, layout/sun orchestration
```

### What each file *means* (and when you would edit it)

**`index.html`** is the skeleton. Every screen exists in it from the start: the guided-setup dialog, the Setup form, the dashboard, the garden, the layout, the season, the plants library. JavaScript fills in the empty containers (`<div id="home-tasks"></div>`) and **shows or hides** whole sections. Edit it to add a new button, panel or form field. Every element JavaScript needs to find has an `id`.

**`styles.css` and `app.css`** are the look. Two files for historical reasons (Lesson 13). `app.css` is loaded *after* `styles.css`, so it wins ties. Edit `app.css` for new styling.

**`00-core.js`** defines the global `APP` object, the `APP.config` constants (storage key, schema version, current year) and **`APP.state`**: the blank starting state. Edit it when you add a new saved field (Lesson 4).

**`01-dom.js`** is a toolbox of "do something to the page" helpers (`APP.dom.html(el, string)`, `APP.dom.show(el, bool)`…), a **registry of elements** (`APP.dom.refs`, built from a list of ids), and the function that draws the **Leaflet map** (`APP.dom.renderPropertyMap`).

**`02-utils.js`** is pure helpers with no page access: `U.num`, `U.clamp`, `U.round`, `U.escape`, `U.parseDate`, `U.isoDate`, `U.addDays`, `U.formatDate`, `U.csv`, `U.uid`, `U.debounce`… If you find yourself writing the same few lines twice, it probably belongs here.

**`03-data.js`** is the crop catalog: 25 rows made by a tiny `crop(...)` factory function. **`03-plants.js`** is "knowledge" about plants that is not a number in a table: emoji, good/bad neighbours, indoor-start weeks, harvest-window length, row spacing, and the pest/disease library (`P.problems`). These two files are the easiest place to add content.

**`04-climate.js`** (`APP.network`) talks to the internet: ZIP→city, ZIP→hardiness zone, weather, **frost dates** from 10 years of history, address→coordinates. All other files that need the network call into this one.

**`04-grow-guide.js`** (`APP.growGuide`) is the older "guide" content: discovery cards, care profiles, companion advice text, soil pH math, beneficial flowers, and **`G.tasks`** which builds the to-do list.

**`04-sun.js`** (`APP.sun`) is a self-contained maths engine: where is the sun, where does an object's shadow fall, how many hours of sun does a point get over a day / the year. No DOM. Lesson 12.

**`04-trees.js`** (`APP.trees`) reads satellite tile pixels to find tree crowns and asks OpenStreetMap for buildings.

**`04-layout.js`** (`APP.layout`) defines the *kinds* of objects you can place (bed, coop, tree, house…), and builds the HTML for the property canvas and the inspector panel.

**`04-season.js`** (`APP.season`) turns crop dates into timeline *phases*, decides the "ideal planting window", builds the **roadmap** (prep tasks and per-crop steps) and the **Gantt chart** HTML.

**`05-model.js`** (`APP.model`) is the heart: how many plants, how much area, which bed, what dates. Lesson 7.

**`06-analytics.js`** (`APP.analytics`) looks at the finished plan and produces *findings* ("Garden plan fits", "Soil pH follow-up recommended"…) and a readiness score.

**`07-charts.js`**, **`08-tables.js`**, **`09-views.js`** build visuals from plan data: Chart.js configs, HTML tables, HTML snippets.

**`09-app.js`** (`APP.app`) is the "app feel": theme switching, bottom sheets, the Home alerts and tasks, the bed planner, the plant sheet, the libraries. **`09-help.js`** is the Help sheet and guided tour.

**`10-storage.js`** is 7 lines: save/load/clear the plan in `localStorage`.

**`99-controller.js`** (`APP.controller`, usually abbreviated `C`) is the biggest file (500 lines of dense code). It wires everything: it runs at startup, attaches event listeners, and defines the `capture → generate → render` loop plus the layout/sun/onboarding orchestration. Lesson 8.

The numbers in the file names (`00`, `01`… `99`) are **load order**. They are not decoration. See Lesson 3.

---

## Lesson 3: How the browser loads the app

### The page and its scripts

At the bottom of `index.html` is a list of `<script>` tags:

```html
<script src="…leaflet.js"></script>     <!-- map library (from a CDN) -->
<script src="…chart.umd.min.js"></script> <!-- chart library (from a CDN) -->
<script src="js/00-core.js"></script>
<script src="js/01-dom.js"></script>
…
<script src="js/99-controller.js"></script>
```

The browser downloads and runs them **top to bottom, one at a time**. Later files use things defined by earlier files. If a file runs before something it needs exists, you get an error like `Cannot read properties of undefined`. That is why `00-core.js` (creates `APP`) is first and `99-controller.js` (uses everything) is last.

### No modules: the `APP` namespace pattern

Modern code uses `import`/`export`. This app predates that choice and avoids it for simplicity. Instead every file is wrapped in an **IIFE** (a function that calls itself immediately) and attaches what it wants to share onto one global object, `APP`:

```js
// js/02-utils.js (abridged)
(function (APP) {
  'use strict';
  var U = APP.utils = {};                       // create APP.utils, keep a short local name U
  U.clamp = function (n, min, max) { return Math.min(max, Math.max(min, n)); };
  // …
}(window.APP));                                 // call the function right now, passing APP in
```

Three things to notice:

1. **Why the wrapper?** Variables declared with `var` inside a function are private to it. Without the wrapper, every `var U` would leak onto `window` and files would overwrite each other.
2. **`APP.utils = {}`** is how a file "exports": other files call `APP.utils.clamp(...)`.
3. **Short local names.** Inside a file you will see `var U = APP.utils`, `var C = APP.controller`, `var S = APP.season`, `var P = APP.plants`, `var V = APP.views`, `var M = APP.model`. They are only abbreviations for the namespace objects. When you read `U.num(...)` it is `APP.utils.num(...)`.

Namespaces you will meet: `APP.config`, `APP.state`, `APP.dom`, `APP.utils`, `APP.data`, `APP.plants`, `APP.network`, `APP.growGuide`, `APP.sun`, `APP.trees`, `APP.layout`, `APP.season`, `APP.model`, `APP.analytics`, `APP.charts`, `APP.tables`, `APP.views`, `APP.app`, `APP.help`, `APP.storage`, `APP.controller`.

### The code style you will see

The code is written in **older JavaScript style on purpose** (works everywhere, no tooling): `var` instead of `let/const`, `function () {}` instead of `=>`, string concatenation (`'<b>' + x + '</b>'`) instead of template literals. Many functions are written as **one very long line**. Do not be alarmed; it is the same logic you know, just compressed.

> **Reading dense code:** paste a long line into an editor and run "Format Document" (VS Code) just to *read* it. Do not commit the reformatting unless you mean to; it makes diffs huge.

### Startup sequence

When the last script (`99-controller.js`) runs it ends with a DOM-ready hook that calls `C.init()`. In plain English, `C.init` does:

1. `APP.dom.init()`: look up every element in the id list and store it in `APP.dom.refs` (also `D`).
2. Check the crop catalog is sane (`APP.model.validateCatalog`).
3. **Load the saved plan** (`APP.storage.load()`); if there is one, replace `APP.state.inputs` with it.
4. `C.normalizeInputs()`: fill in any missing fields so old saves don't break; `C.reconcileBeds()` to keep beds and layout boxes 1:1.
5. `C.renderInputs()`: write the state into the Setup form fields.
6. `C.bind()`: attach all the event listeners.
7. `C.activateTab(...)`: show the right screen.
8. If the plan was already set up, `C.generate('Initial plan')`; then `C.startExperience(...)` shows the guided setup (new user) or the dashboard.
9. `APP.app.init()` and `APP.help.init()`: the app-shell and help listeners.

---

## Lesson 4: State

Everything that changes lives in one object, `APP.state`, created in `00-core.js`:

```js
APP.state = {
  inputs: {                       // ← saved to localStorage (the user's data)
    setupComplete: false,
    location:  { address:'', zip:'', hardinessZone:'', lastFrost50:'', lastFrost10:'',
                 firstFrost50:'', firstFrost10:'', datesOverridden:false, … },
    household: { adults:0, children:0, targetSharePct:50 },
    land:      { buildableAreaSqFt:0, gardenAreaSqFt:0, sunExposure:'Full sun' },
    cropOverrides:{},             // per-crop edits, e.g. { tomato:{ sowDate:'2027-05-10' } }
    selectedCropIds:[],           // which crops are in the plan
    gardens:[ {id:'garden-main', …} ],
    beds:[],                      // [{id,name,widthFt,lengthFt,gardenId}]
    plantings:[], harvests:[], plantNotes:{}, taskStatus:{}, soilPhByBed:{},
    assignments:{},               // { cropId: bedId }
    year: 2026,
    flock:{ enabled:false, … },
    layout:{ widthFt:120, lengthFt:80, objects:[] }
  },
  results: null,                  // ← NOT saved: the calculated plan (rebuilt on load)
  audit: [],                      // ← NOT saved: the activity log
  ui: { activeTab:'setup', selectedLayoutId:'', … }   // ← NOT saved: screen state
};
```

### The three zones

| Zone | Saved? | What it is | Example |
|---|---|---|---|
| `inputs` | **yes** | facts the user entered or chose | household size, beds, frost dates |
| `results` | no | the *derived* plan; always rebuilt from `inputs` | `results.plan.cropRows`, `results.quality` |
| `ui` | no | what is on screen right now | active tab, selected layout object, tour step |

**Rule of thumb for adding a feature:** if the user would be upset to lose it on reload, it goes in `inputs`. If it can be recomputed, it goes in `results` or is computed on the fly. If it is "which panel is open", it goes in `ui`.

### Dates are strings

Dates are stored as ISO strings like `'2027-04-03'`. The helpers `U.parseDate` (string → `Date` at noon local time, which avoids off-by-one-day bugs around midnight/DST), `U.isoDate` (`Date` → string) and `U.addDays('2027-04-03', 14)` do all the date work. ISO strings sort correctly as plain text, so you will see comparisons like `a.date < b.date` on strings. That is intentional.

### Object shapes you will use a lot

**A bed** (`inputs.beds[i]`): `{ id, name, gardenId, widthFt, lengthFt }`. *Width is the short side, length the long side.*

**A layout object** (`inputs.layout.objects[i]`):

```js
{ id, type:'garden-bed' | 'tree' | 'house' | 'coop' | …, label,
  x, y, width, height, rotation,        // feet; x east, y south from the box's top-left corner
  linkedBedId,                          // only for beds: points at inputs.beds[].id
  heightFt, foliage, castsShadow,       // optional; used by the sun engine
  source: 'satellite' | 'osm' }         // present only on scanned objects
```

*A layout bed box has `width` = the bed's long side and `height` = its short side* (so a 4×10 ft bed is `width:10, height:4`). That is the opposite naming of the bed record, which is a classic source of confusion. `C.reconcileBeds` and `C.newBedFromObject` convert between the two.

**A crop row** (`results.plan.cropRows[i]`): `{ cropId, name, family, plants, areaSqFt, yieldLbs, sowDate, harvestDate, fallSowDate, bedId, shadeTolerance, … }`.

### `normalizeInputs` and `schemaVersion`

When you add a new field to `inputs`, **old saved plans won't have it.** `C.normalizeInputs()` runs after loading and fills missing values, for example:

```js
i.cropOverrides = i.cropOverrides || {};
i.taskStatus    = i.taskStatus    || {};
```

For a change that cannot be patched safely, bump `APP.config.schemaVersion` in `00-core.js`. `APP.storage.load()` refuses a save with a different version, so the user starts clean. (We did this once when we removed the demo data.) Use it sparingly because it discards saved plans.

---

## Lesson 5: The main loop

This is the pattern behind nearly every feature. Learn it once.

### Step 1 – capture (page → state)

Typing in a Setup field fires a `change` event. In `C.bind()`:

```js
['zip','zone','last-frost-50', …, 'adults','children','garden-area', …].forEach(function (id) {
  APP.dom.on(D[id], 'change', C.scheduleGenerate);
});
```

`C.scheduleGenerate` is a **debounced** wrapper (waits 250 ms after the last event) that calls `C.capture()` then `C.generate()`. `C.capture()` reads every form field into `APP.state.inputs`:

```js
i.household = { adults: U.num(APP.dom.value(D.adults)), children: …, targetSharePct: … };
```

### Step 2 – generate (state → results)

```js
C.generate = function (reason) {
  var issues = C.validate();              // empty ZIP? no people? → show an error and stop
  …
  setTimeout(function () {
    APP.model.sunByBed = C.sunMap();      // give the model each bed's sun hours (layout → plan)
    var plan    = APP.model.buildPlan(APP.state.inputs);           // 05-model.js
    var quality = APP.analytics.evaluate(plan, APP.state.inputs);  // 06-analytics.js
    APP.state.results = { plan: plan, quality: quality };
    APP.state.inputs.setupComplete = true;
    APP.state.inputs.assignments = plan.assignments;               // remember crop→bed choices
    C.renderResults();                    // step 3
    C.syncWorkspace();
    APP.storage.save();                   // persist the inputs
    …
  }, 0);
};
```

Pure maths in the middle; side effects (writing the page, saving) around it. `buildPlan` does **not** touch the page. That separation is why you can test it in the console without clicking anything.

### Step 3 – render (results → page)

`C.renderResults()` is a long list of "put this HTML in that element":

```js
APP.dom.html(D['findings-list'], APP.views.findings(q.findings));
APP.dom.html(D['calendar-table'], APP.tables.calendar(p));
C.renderDashboard(); C.renderGuide(); C.renderLayout(); C.renderCharts(); C.renderAudit();
if (APP.app) APP.app.render();            // Home, bed planner, season, library…
```

Every `render…` function builds a **string of HTML** from data and assigns it to an element's `innerHTML`. There is no "virtual DOM" and no automatic diffing: if you want the page to update, **you call the render function**.

### The loop in one picture

```text
user types ──► C.capture() ──► APP.state.inputs ──► C.generate() ──► APP.state.results
                                      ▲                                    │
                                      │                              C.renderResults()
                              APP.storage.save()                           │
                                                                    HTML in the page
```

### Two other triggers

- **Clicks that change data directly** (add a plant, change a bed, tick a task) edit `APP.state.inputs` and then call `C.generate(...)` or a specific `render…`.
- **Pure view changes** (switch tab, open a sheet) only touch `APP.state.ui` and the DOM; no regenerate.

---

## Lesson 6: The data layer

### `03-data.js`: the crop catalog

```js
function crop(id, name, family, yieldLb, consumeLb, spacing, days, offset, tender, cool, heat, source) { … }
APP.data.crops = [
  crop('tomato', 'Tomato', 'Nightshade', 9, 28, 24, 78, 14, true, false, false),
  crop('pea',    'Garden pea', 'Legume', 0.5, 8, 3, 62, -42, false, true, true),
  …
];
```

Reading a row: `yieldLbsPerPlant`, `lbsPerPersonPerYear` (how much one person eats per year), `spacingIn`, `daysToMaturity`, **`sowOffsetDaysFromFrost`** (days after the relevant frost date to sow; negative = before), `frostTender`, `coolSeason`, `heatSensitive`.

Right below it, `APP.data.shadeProfiles` maps crop ids to `'full' | 'part' | 'shade'` (how much sun they need) and a loop copies that onto each crop as `crop.shadeTolerance`.

### `03-plants.js`: plant knowledge (`APP.plants`, alias `P`)

| Property | Meaning |
|---|---|
| `P.emoji` / `P.icon(id)` | the emoji "avatar" for each crop (fallback 🌱) |
| `P.indoorWeeks` | weeks to start seed indoors before transplanting (0/missing = direct sow) |
| `P.harvestDays` | how long a crop keeps producing once harvest starts |
| `P.rowIn`, `P.depthIn` | row spacing and sowing depth |
| `P.good`, `P.bad` | neighbour lists, **automatically made symmetric** by `closure()` so you only list a pair once |
| `P.problems` | the pest/disease/disorder library (array of objects) |
| `P.problemsFor(cropId)` | filters problems by crop id, family or `'*'` (all) |

A problem entry:

```js
{ id:'aphids', type:'pest', emoji:'🐛', name:'Aphids', affects:['*'], season:'…',
  symptoms:'…', confirm:'…', control:'…', prevent:'…' }
```

`affects` can contain `'*'` (everything), crop ids (`'tomato'`), or family names (`'Brassica'`).

> **Where to add plant content:** a new crop touches `03-data.js` (the row + a `shadeProfiles` entry), `03-plants.js` (emoji, weeks, harvest days, spacing, neighbours) and sometimes `04-grow-guide.js` (pH range). Recipe in Lesson 15.

---

## Lesson 7: The model

`js/05-model.js` is the "business logic". It is only `APP.model` (alias `M`) and **never touches the page**.

### Step A: `M.cropRows(inputs)`: one row per selected crop

For each selected crop it computes:

```text
people   = adults + children
plants   = ceil( people × lbsPerPersonPerYear × targetShare ÷ yieldLbsPerPlant )
area     = plants × (spacingIn / 12)²                       (square feet)
base     = frostTender ? lastFrost10 : lastFrost50           (which frost date it keys off)
sowDate  = base + sowOffsetDaysFromFrost                      (or cropOverrides[id].sowDate if set)
harvest  = sowDate + daysToMaturity
fall     = (coolSeason) firstFrost − daysToMaturity − 14     (a second sowing)
```

Two nice details: (1) **your harvest log recalibrates yield** (if you recorded weight and plant counts, `observedYield` replaces the catalog number); (2) `cropOverrides` lets the plant sheet's "Confirm date" change just one crop's sow date.

### Step B: `M.assignBeds(rows, beds, prior, plantings, year)`: which crop goes in which bed

Biggest crops first. For each crop it ranks the beds with a comparator:

1. avoid beds that had the **same plant family within the last 3 years** (rotation, from `inputs.plantings`);
2. if beds have sun data (`M.sunByBed`) and the sun difference is > 0.5 h: **sun-lovers take the sunniest bed, shade-tolerant crops leave sunny beds free**;
3. otherwise prefer the bed with the most remaining area.

It keeps the previous choice (`prior[cropId]`) when it still fits, which stops crops from jumping around on every recalculation. It only picks beds that have room (`capacity >= row.areaSqFt`) when any do.

### Step C: `M.buildPlan(inputs)`: the final plan object

```js
{ cropRows, bedRows, harvestRows, assignments, flock, gardenTimeline,
  people, requiredAreaSqFt, bedAreaSqFt, gardenAreaSqFt }
```

`bedRows` gives each bed its `usedSqFt` / `remainingSqFt`. `M.flock` sizes the coop and run; `M.gardenTimeline` schedules the chickens visiting beds after harvest, with a safety interval.

### `06-analytics.js`: findings

`A.evaluate(plan, inputs)` builds a list of **findings** (`{severity:'good'|'warn'|'bad', title, detail, next}`) by running a series of `if` checks, e.g. capacity shortfall, rotation conflicts, same-family clustering, soil pH mismatches. It also returns `readiness` (100 minus 10 per warning, minus 15 for a shortfall), `errors`, `warnings`, `availableAreaSqFt`, `shortfallSqFt`.

> **Rule for new rules:** add one `add('warn', 'Title', 'What we saw', 'What to do next')` line. That is the whole API.

---

## Lesson 8: The controller

`99-controller.js` is long because it is the glue. It is organised in rough sections; use your editor's search for the function names below.

| Section | Functions |
|---|---|
| **Startup & form sync** | `init`, `normalizeInputs`, `renderInputs`, `renderPickers`, `bind`, `capture`, `validate` |
| **The main loop** | `scheduleGenerate`, `generate`, `renderResults`, `renderDashboard`, `renderCharts`, `renderAudit`, `message` |
| **Tabs & screens** | `activateTab`, `switchTab`, `syncWorkspace`, `startExperience` |
| **Guided setup** | `openOnboarding`, `onboardingLookup`, `onboardingNext`, `captureOnboarding`, `finishOnboarding`, `buildBeds`, `buildLayout` |
| **Location & climate** | `lookupAddress`, `lookupOnline`, `useDeviceLocation`, `applyFrost`, `autoFrost`, `renderClimateNote` |
| **Beds ↔ layout sync** | `reconcileBeds`, `bedObject`, `freeSpot`, `newBedFromObject`, `dropBed`, `addBed`, `removeBed`, `bedEdit`, `addLayoutObject`, `layoutFieldChange`, `layoutInspectorAction` |
| **Layout & map** | `renderLayout`, `saveLayout`, `layoutPointer*`, `mapObjectMoved`, `mapSetCenter`, `mapTrace`, `scanSurroundings` |
| **Sun & shade** | `computeSun`, `computeYear`, `cropFit`, `yearModel`, `renderYear`, `paintHeat`, `sunReadout`, `sunControlsChanged`, `sunPlay`, `sunMap` |
| **Planning year** | `setPlanYear`, `recordSeason` |
| **Import / export / reset** | `exportPlan`, `importPlan`, `exportTable`, `exportAudit`, `reset` |

### Event wiring

`C.bind()` is a long list of `APP.dom.on(element, 'event', handler)`. For elements that are created *later* (inside re-rendered HTML) it uses **event delegation**: one listener on a stable parent that checks what was clicked. Example:

```js
// 09-app.js: one document-level listener handles every "data-plant" element, no matter when it was created
doc.addEventListener('click', function (e) {
  var t = e.target, el;
  if ((el = t.closest('[data-plant]'))) { A.openPlant(el.dataset.plant); return; }
  if ((el = t.closest('[data-plant-tab]'))) { A.plantTab = el.dataset.plantTab; A.refreshPlant(); return; }
  …
});
```

**Why this matters:** when you re-render, `innerHTML = '…'` destroys the old elements *and their listeners*. Delegation avoids re-attaching. The `data-*` attributes (`data-plant="tomato"`) are how HTML says "this button means *this*"; read them back with `el.dataset.plant`.

### Beds ↔ layout sync (the invariant)

> **Every plan bed has exactly one layout box, and every layout bed box has exactly one plan bed.**

`C.reconcileBeds()` enforces it. It: removes layout boxes whose bed is gone; creates beds for unlinked boxes; creates boxes for beds without one; and for linked pairs copies the bed's name and size onto the box. It runs at startup and after every bed edit. Layout-side edits (`layoutFieldChange`, delete/duplicate in `layoutInspectorAction`) update the bed directly. If you add any new way to create or delete beds, **route it through these helpers**.

### Tabs

The page has *panels* (`data-app-panel`) and *view stacks* (`data-plan-view`):

- `#layout-panel`, `#audit-page`, and the "plan" `main` (which holds Setup + results) are `data-app-panel`s. `activateTab(name)` shows the right one.
- Inside the results workspace, `dashboard`, `crops`, `guide`, `calendar` are `data-plan-view` stacks.
- The bottom bar has 5 tabs: Home (`dashboard`), Garden (`crops`), Layout (`layout`), Season (`calendar`), Plants (`guide`). *Setup* and *Activity* are reached from the ⋯ menu.
- `C.syncWorkspace` shows the "Start guided setup" prompt instead of the results when no plan exists yet.

---

## Lesson 9: Rendering

### `01-dom.js`: tiny helpers

```js
APP.dom.html(el, string)      // el.innerHTML = string  (null-safe)
APP.dom.text(el, string)      // el.textContent = string
APP.dom.value(el, [v])        // get or set an input's value
APP.dom.show(el, bool)        // sets the `hidden` attribute
APP.dom.on(el, evt, fn)       // addEventListener (null-safe)
```

Null-safety is why `D['some-id']` can be missing without crashing; but it also means a **typo in an id silently does nothing**.

### The element registry

At the top of `01-dom.js` there is an array `ids = ['onboarding-address', …]`. `APP.dom.init()` does `refs[id] = document.getElementById(id)` for each. Code then uses `D['kpi-grid']`.

> **Gotcha you will hit:** if you add an element to `index.html` and use `D['my-new-id']`, you must **also add `'my-new-id'` to that `ids` array**. Otherwise `D['my-new-id']` is `undefined`. (Alternatively use `document.getElementById` directly, as `09-app.js` and `09-help.js` do.)

### Building HTML from data

Views are functions that return HTML strings:

```js
// js/09-views.js
V.kpiCard = function (o) {
  return '<article class="kpi ' + (o.tone || '') + '">' +
    '<div class="kpi-top"><span class="kpi-icon">' + o.icon + '</span><span class="kpi-label">' + U.escape(o.label) + '</span></div>' +
    '<strong>' + o.value + '</strong><small>' + o.sub + '</small></article>';
};
```

### Always escape user text: `U.escape`

Anything a person typed (bed names, notes, plant names) must go through `U.escape()` before it is placed in HTML. It turns `<`, `>`, `&`, quotes into entities. Without it, a bed named `<img src=x onerror=…>` would run code (this is called **XSS**). You will see `U.escape(...)` everywhere user text is inserted; keep doing it. Values that are numbers or fixed strings from the code (like `o.icon`) do not need it.

### Where each kind of visual lives

| You want to change… | Edit |
|---|---|
| a KPI card, a findings list, the "up next" list, the year-shade panels | `09-views.js` |
| a table (crop plan, bed plan, calendar, flock, harvest log) | `08-tables.js` |
| a chart (colors, axes, tooltips, type) | `07-charts.js` |
| Home alerts, bed planner, plant sheet, season, libraries | `09-app.js` |
| the property canvas (boxes on the grid) or the inspector | `04-layout.js` |
| the timeline / Gantt | `04-season.js` (`timelineHtml`, `ganttHtml`) |

### Charts (`07-charts.js`)

Each chart is two steps: a **config function** returns a Chart.js config object (`type`, `data`, `options`), then `C.render(name, canvasContext, config)` destroys any previous chart with that name and creates a new one. Colors come from `C.theme`, which `C.refreshTheme()` reads from CSS variables (`--c-text` and friends) so charts match light/dark. When the theme changes, `09-app.js` listens for a `themechange` event and re-renders the charts.

Two lessons learned the hard way (both already fixed in the code):

- Gradient fills as *scriptable* options can crash Chart.js animations; `C.render` turns off color animation (`options.animations.colors = false`).
- Re-creating a chart on every animation frame makes it flicker. `renderLayout` only re-renders the year chart when its inputs changed.

### The Leaflet map (`APP.dom.renderPropertyMap`)

The map is created **once** and reused (`APP.dom.mapView`). Each render clears a `layerGroup` and re-adds polygons for every layout object and shadow, converting feet to latitude/longitude with `APP.dom.geo` (about 364,000 ft per degree of latitude; longitude scaled by cos(latitude)). It contains a custom toolbar control (Pin property, Add tree, Fix scan, Trace building, Fit) and a separate layer for the scan-preview image.

---

## Lesson 10: The app shell

### `09-app.js` (`APP.app`, alias `A`)

| Area | Functions |
|---|---|
| **Theme** | `themePref`, `applyTheme`, `setTheme` (stores `homestead-theme` in `localStorage`, sets `data-theme` on `<html>`, fires a `themechange` event) |
| **Bottom sheet** | `A.sheet.open(html or node, {cls, restore})`, `A.sheet.close()`; `openMore` moves the hidden `#more-content` node into the sheet and puts it back on close |
| **Titles** | `onTab(name)` updates the app bar |
| **Home** | `forecast` (16 nights of lows from Open-Meteo), `renderHomeAlerts`, `renderHomeTasks` |
| **Garden** | `renderBeds`, `openAdd`, `addToBed` |
| **Season** | `renderRoadmap`, `renderSeason` |
| **Plants** | `renderLibrary`, `renderPests`, `openProblem`, `openPlant`, `plantHtml`, `graphHtml` (the neighbour SVG), `findBar` |
| **Actions** | `togglePlant`, `confirmDate`, `idealDate`, `completeTask` |
| **Entry points** | `A.render()` (re-renders all of the above; called at the end of `C.renderResults`) and `A.init()` (attaches the delegated listeners) |

**Theme without a flash:** a tiny inline `<script>` in `<head>` reads `homestead-theme` and sets `data-theme` *before* the page paints, so there is no light→dark flicker.

**The plant sheet** (`plantHtml`) is a big string builder: header, tabs (Overview, Neighbours, Care, Pests & diseases, Notes), and per-tab content. The tab buttons just set `A.plantTab` and call `A.refreshPlant()`, which rebuilds the sheet body while preserving the scroll position.

### `09-help.js` (`APP.help`, alias `H`)

- `H.topics`: the Help accordion (array of `[title, text]`). Edit text here.
- `H.steps`: the tour. Each step is `{ tab, sel, title, body }`: switch to `tab`, spotlight the element matching the CSS selector `sel`, show `title`/`body`. A step without `sel` (or whose element isn't visible) shows a centered card.
- `H.place()` measures the element with `getBoundingClientRect()`, scrolls it into view (`behavior:'instant'`, important because the page has `scroll-behavior: smooth` which would make measurements stale), positions the spotlight `div` over it and docks the card above/below.
- The spotlight dimming is a CSS trick: a huge `box-shadow: 0 0 0 9999px rgba(…)` on the spotlight box darkens everything *outside* it.
- First-run offer: `finishOnboarding` calls `H.offer()` once; `homestead-tour-done` in `localStorage` records that it was shown.

---

## Lesson 11: Climate, season and roadmap

### `04-climate.js` (`APP.network`)

Every function returns a **Promise** (the result arrives later). Pattern:

```js
N.fetchJson(url)                 // fetch + timeout (10 s) + JSON parse, rejects on error
 .then(function (data) { … })    // success
 .catch(function (err) { … });   // failure: show a message, never crash
```

Services used (all free, no keys): `zippopotam.us` (ZIP→city), `phzmapi.org` (hardiness zone), `open-meteo.com` (forecast), `archive-api.open-meteo.com` (history), `nominatim.openstreetmap.org` (address→lat/lon).

**Frost dates (`N.frostDates`)**: downloads ~10 years of daily minimum temperatures, then for each year finds the *last day ≤ 32 °F before July 1* (last spring frost) and the *first day ≤ 32 °F from July 1* (first fall frost). The **50 % date** is the median across years; the **10 % "safe" date** is the 90th percentile of last-frost dates (and the 10th percentile of first-frost dates). That is the same method frost-date tables use; it is just computed for the user's coordinates.

### The Home frost forecast (`A.forecast` in `09-app.js`)

Requests hourly temperatures for 16 days plus each day's sunset. For each date it takes the **minimum between 6 pm that day and 9 am the next day** (the "night of" that date). Thresholds: ≤ 36 °F frost possible, ≤ 32 °F freeze, ≤ 28 °F hard freeze. The warning's deadline is the **sunset time of that date**, so the user is told *when* to act.

### `04-season.js` (`APP.season`, alias `S`)

- **`S.phases(row)`** turns one crop row into timeline segments: `start` (indoors), `harden` (last 10 days before transplanting), `grow`, `harvest`, plus a fall repeat. `P.indoorWeeks` decides if there is an indoor start.
- **`S.window(crop, inputs)` / `S.assess(...)`**: the "ideal planting window" and the verdict text (good / early / late / risky) shown in the plant sheet's *Find the perfect time* card.
- **`S.timelineHtml`**: the whole-year overview. It draws one row per crop; each segment is an absolutely-positioned `<i>` whose `left`/`width` are percentages of the year. Frost bands and the "today" line are pure CSS gradients driven by custom properties (`--f1`, `--f2`, `--today`).
- **`S.roadmap(plan, inputs)`**: the to-do tasks. Prep tasks are anchored to the first planting action `F` (e.g. "order seeds" = `F − 60 … F − 42` days). Per-crop tasks come from the phases. If the plan is for the near future and a prep window has already passed, it is moved to start today (`catchUp`).
- **`S.ganttHtml` / `S.roadmapGantt`**: a general Gantt for any date window: rows, bars, month header, frost shading, today line.
- **`S.monthlyDetail`**: powers the dashboard month chart (what starts, what is sown, what is harvested, and projected pounds spread over each harvest window).

### Planning a new year: `C.setPlanYear(y)`

Saves the current season's bed assignments into `inputs.plantings` (so rotation checks work next year), shifts the four frost dates and any custom sow dates to the new year (`'2026-04-03'` → `'2027-04-03'`), sets `inputs.year`, re-renders the form and regenerates.

---

## Lesson 12: Layout, sun and shadows, trees and the map

### Coordinates

The layout is a rectangle of `widthFt × lengthFt`. **x increases east, y increases south**; the top-left corner is `(0,0)`. North is up. The rectangle is *centered* on the property's latitude/longitude, which is how it lines up with the real map.

### `04-layout.js`

- `L.types`: the catalog of object types (label, icon, color, default size). **Add a new object type here** (and in the `<select id="layout-object-type">` in `index.html`).
- `L.object`, `L.canvas`: build the HTML for each box (a `<button class="layout-object …">` positioned with CSS custom properties `--layout-left`, `--layout-top`, … in percent).
- `L.inspector`: the right-hand "selected object" form. Inputs carry `data-layout-field="width"` etc.; one `change` listener in the controller (`layoutFieldChange`) handles them all.
- `L.shadeAnalysis`: converts the sun engine's numbers into per-bed shade report items.

### `04-sun.js`: the shadow engine (pure maths)

**Sun position.** Given latitude, date and *solar time* (12:00 = sun due south), compute the sun's **altitude** (height above the horizon) and **azimuth** (compass direction). It is the standard declination / hour-angle formula:

```js
S.position = function (lat, iso, h) {
  var d = S.declination(S.dayOfYear(iso)) * RAD, f = lat * RAD, H = (h - 12) * 15 * RAD;
  var alt = Math.asin(Math.sin(f)*Math.sin(d) + Math.cos(f)*Math.cos(d)*Math.cos(H));
  var az  = Math.atan2(Math.sin(H), Math.cos(H)*Math.sin(f) - Math.tan(d)*Math.cos(f)) / RAD + 180;
  return { alt: alt / RAD, az: (az + 360) % 360 };
};
```

**A shadow polygon.** For an object of height `h` and sun altitude `a`, the shadow is `h / tan(a)` feet long, pointing away from the sun. The code takes the object's footprint polygon, shifts it along that vector, and returns the **convex hull** of the two (`hull()` is Andrew's monotone-chain algorithm). *Trees* are modelled as an elevated crown: the hull of the footprint shifted by `0.3h/tan(a)` and by `h/tan(a)`, so ground right under a high-sun tree is shaded, but not a solid wall from trunk to tip. Each shadow also has a **weight** (how much light it blocks): buildings 1.0, evergreens 0.85, deciduous trees 0.25 leaf-off up to 1.0 leaf-on (`S.leafFactor(dayOfYear)` ramps between mid-April and mid-May and again in October/November).

**Which objects cast shadows.** `S.shadowOn(o)`: `o.castsShadow === true`, or (it isn't `false` and it is a tree). `S.castsShadow(o)` also requires a height above 0.4 ft. The inspector's "Casts a shadow" checkbox writes `castsShadow`.

**Sun-hours.** `S.bedsSun` steps through the day in half-hour steps while the sun is above 5°, builds the shadows once per step, and tests a 7×3 grid of sample points inside each bed. Light at a point is `1 − (strongest covering shadow weight)`. Sum × 0.5 h gives hours of direct sun.

**The whole-year analysis (`S.analyze`).** Repeats that for 24 dates spread through the year, over both bed sample points and a ground grid (about 40×27 cells), by *rasterizing* each shadow only over the grid cells under its bounding box (much faster than testing every cell against every shadow). From this we get monthly sun per bed, the shade-map heat grid, `S.bestSpot` (largest-average sunny/shady open rectangle using a summed-area table) and `S.impact` (re-runs the growing season "without this tree" to show what each shadow costs).

**Cost control:** `C.computeSun` and `C.computeYear` cache by a `JSON.stringify` of everything that affects them (`C.layoutKey`, latitude, date, tree-growth years). During a drag the year analysis is skipped until you drop.

### Tree growth

`S.project(layout, years)` returns a *copy* of the layout where trees are taller and wider (`+1.8 ft/yr` for trees, `+1.2` for orchard blocks, up to a mature height). All calculations then run on the projected copy; the saved layout is untouched.

### `04-trees.js`: finding real trees

This is a **heuristic** (a set of rules of thumb), not machine learning, so it has blind spots. Knowing the rules tells you where it will fail.

1. **Imagery.** `T.fetchImagery` works out which map tiles (z19, about 0.77 ft per pixel) cover the layout box, loads them into an off-screen `<canvas>`, and reads the pixels (possible because the tile server allows cross-origin reads).
2. **Canopy test (`T.detect`).** It samples a 2 ft grid, averaging a 3×3 block of pixels for colour (`r, g, b`), brightness (`l`) and texture (`sd`, the standard deviation of brightness). A cell counts as canopy if either:
   - **green and leafy:** green clearly beats red and blue (`g > 1.03r`, `g > 1.06b`) **and** it is dark (`l <` the sensitivity's limit) **or** textured (`sd >` the limit); or
   - **dark conifer assist** (every setting except Strict): very dark (`l < 78`), textured (`sd > 6`), leaning green (`g ≥ r + 3`, blue no more than ~10 % above green). Near-black spruce and pine look blue-black from above and fail the plain green test; neutral gray asphalt and blue-gray roofs still fail this one.
   The limits per sensitivity are in the `SENS` table: Strict `82/20`, Normal `102/15`, Loose `124/11`, Very loose `150/8` (brightness / texture). Higher = accepts brighter, smoother, lighter-green foliage (and more lawn).
3. **Cleanup.** A majority filter drops lone specks and fills pinholes.
4. **Crowns.** `distanceTransform` measures how far each canopy cell is from the nearest non-canopy cell; the code repeatedly places the biggest circle that fits, erases it, and repeats (circle packing) until the biggest remaining circle is under 8 ft or 300 crowns have been found. Crown diameter is capped at 34 ft so a solid forest becomes many plausible trees.
5. **Heights** are *guessed* from crown size (`10 + 1.2 × diameter`, clamped to 15–65 ft) unless the user picks a fixed height; crowns with a very dark average are marked evergreen.
6. **Buildings and tagged trees.** `T.fetchOsm` asks Overpass (three mirrors raced in parallel) for `building` ways and `natural=tree` nodes; building polygons become **minimum-area rotated rectangles** (`obb`).
7. **Skipping.** A detected crown is dropped if its centre lies inside one of your beds or a building's **real rotated footprint** (1 ft margin), or if it duplicates a tree you already placed or one OpenStreetMap has.

Scanned objects carry `source:'satellite'|'osm'`, which is how "Remove scanned objects" knows what to delete; **trees you add by hand have no `source`** and are never removed by a re-scan.

**Why a tree can be missed** (use this when debugging a scan): it was outside the scanned margin; its colour failed the tests (leaf-off imagery, very light young foliage, deep shadow); it was a tight cluster merged into one crown or under 8 ft; or its centre fell inside a bed/building footprint. The next section helps you see which.

**The scan preview.** `T.detect` also fills an array `cls` (one entry per 2 ft cell): `1` counted as canopy, `2` dark but not counted, `3` green but smooth/bright. `T.previewUrl(det)` paints that into a tiny PNG (one pixel per cell) and `C.applyScanMask` lays it over the map with `APP.dom.setScanOverlay` (a Leaflet `imageOverlay`; CSS `image-rendering: pixelated` keeps it crisp). Green = counted, orange = dark and ignored (possible evergreen or shadow), violet = lawn-like or light foliage. The picture is kept in memory only (`T.last`), so it is rebuilt by each scan.

**Fixing the scan with the brush, and learning from it.** `T.detect` also keeps each cell's raw features (`feat`: r, g, b, brightness, texture) and its brightness (`lum`) in `T.last`. The map's **Fix scan** tool arms a brush (`view.brush` in `01-dom.js`; the panel lives in `index.html` as `#brush-panel`). A map click calls `C.brushClick`, which converts the click to feet from the site centre and calls `T.applyBrush`:

- **"These are trees":** every non-counted cell inside the brush (except plain bright, smooth lawn) becomes canopy; `T.pack` (the same circle-packing used by the scan) turns the new cells into crowns, which become normal `tree` objects flagged `marked:true` (no `source`, so re-scans never delete them).
- **"Not trees":** counted cells in the brush are cleared and scanned/marked trees whose centre is inside it are deleted.
- Either way the cells' features are stored as **teaching samples** (up to 700 per class, in `localStorage` under `homestead-tree-teach`), and the preview picture is rebuilt.

On the next scan, if the user has at least 12 samples of a class, `T.detect` compares every *near-miss* cell (orange or violet) with the taught examples by **nearest neighbour** in a normalised colour/texture space: clearly like a confirmed tree (distance < 0.045 and 40 % closer than to any rejected example) and it is counted; counted cells that are clearly like a rejected example (< 0.04) are dropped. It deliberately never promotes pavement or bright lawn. This is a tiny **k = 1 nearest-neighbour classifier**, a real (if small) form of learning, but it is local to one browser and one kind of imagery; it is not a trained neural network and it does not improve the app for other users. `Learn from my corrections` (`#scan-learn`) turns it off for a scan, and `Forget what I taught` calls `T.teachClear`.

**Adding a tree by hand.** The map toolbar's **Add tree** button arms a mode; the next map click calls `C.mapAddTree`, which converts the click's latitude/longitude into layout feet (the same maths as `mapTrace`), opens a small sheet for height, crown width and foliage, and `C.confirmAddTree` creates a normal `tree` layout object. The sheet remembers your last values (`ui.lastTree`) and can re-arm the tool so you can add several in a row.

---

## Lesson 13: Styling

### Two stylesheets, loaded in this order

```html
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="app.css">
```

`styles.css` is the original dark stylesheet **plus several "layers" appended over time** (you can see section comments like `/* ===== Modern theme layer ===== */`, `/* ===== Dashboard ===== */`). `app.css` came last and holds the light theme, the app shell and mobile-style views. Because CSS resolves conflicts by **specificity, then source order**, and the older file uses a lot of `!important`, `app.css` sometimes needs `!important` or a longer selector (such as `html[data-theme="light"] .panel`) to win. That is the single biggest source of CSS confusion in this project (Lesson 18).

### Themes: CSS custom properties ("variables")

At the top of `app.css`:

```css
:root, html[data-theme="light"] { --bg:#f4f0e6; --surface:#fffdf8; --text:#26331a; --green:#3d8b5a; … }
html[data-theme="dark"]         { --bg:#0c1512; --surface:#13201c; --text:#f1f7f4; --green:#5fc283; … }
```

Components use `var(--surface)`, `var(--text)` and so on, so changing a token changes the whole app. `data-theme` is set on `<html>` by `A.applyTheme`. **To re-colour the app, edit the tokens first.**

The `--c-*` tokens (`--c-text`, `--c-muted`, `--c-grid`, `--c-panel`, `--c-border`) exist for **charts**, which read them in JavaScript (`C.refreshTheme`).

### Layout of the page: how the "app" feel works

- `.appbar` is sticky at the top.
- `.app-tabs` is a **fixed bottom bar** on phones; at ≥ 1000 px a media query turns it into a **left rail**.
- Sheets are `position:fixed` overlays that slide up with `transform: translateY(...)` and a CSS transition.
- Safe-area insets (`env(safe-area-inset-bottom)`) keep controls clear of the iPhone home bar.

### Class names to know

`.panel` (a card), `.button` (+ `.primary`, `.secondary`, `.danger`, `.compact`), `.chip`, `.avatar`, `.sheet*`, `.alert-card`, `.bed-tile`, `.plant-bubble`, `.season` / `.s-row` / `.s-track` / `.tl` (timeline), `.find-bar`, `.nb-graph`, `.tour-*`, `.help-*`.

### A real bug to remember: shared class names

At one point the timeline bars used the class `.seg`, which the existing segmented-control buttons also use. The new CSS made every segmented control `position:absolute` and "Winter" appeared floating at the top of the page. The fix was renaming the timeline class to `.tl`. **When you add a class name, search both CSS files for it first.**

---

## Lesson 14: Saving, exporting and the installable app

### `localStorage` keys

| Key | What | Who writes it |
|---|---|---|
| `homestead-planner-v1` | `{ schemaVersion, inputs }` as JSON | `APP.storage.save()` |
| `homestead-theme` | `'light' \| 'dark' \| 'auto'` | `A.setTheme` |
| `homestead-tour-done` | `'1'` once the tour was seen/offered | `H.markSeen` |
| `homestead-tree-teach` | `{pos:[…], neg:[…]}` colour/texture samples from your scan corrections | `T.applyBrush` |

`APP.storage.save()` is called from `C.generate` (and `C.saveLayout` for layout-only edits). To see or clear them: DevTools → Application → Local Storage.

### Export / import

`C.exportPlan` downloads `{ app, version, schemaVersion, exportedAt, inputs, results }` as JSON. `C.importPlan` reads a file, replaces `APP.state.inputs` with `parsed.inputs`, runs `normalizeInputs` + `reconcileBeds`, then regenerates. This is the user's backup path and the way to move a plan between devices.

### PWA: manifest + service worker

- **`manifest.json`** tells the browser the app's name, colors, start URL and **icons** (`icons/*.png`, including a *maskable* one that stays inside the safe zone). With HTTPS (or `localhost`) and a manifest, browsers offer "Install app".
- **`sw.js`** (service worker) is a script that sits between the page and the network. Ours: on install it caches the app shell; on `fetch` for our own files it tries the **network first** (with `cache:'no-cache'` so updates appear immediately) and **falls back to the cache** when offline. CDN libraries (Leaflet/Chart.js) are cached after first use. Map tiles and forecasts are *not* cached.
- **Bumping the cache:** when you add a file to the app shell, add it to the `SHELL` array in `sw.js` and bump `CACHE = 'homestead-vN'`.
- **Registration** is a 1-line script at the bottom of `index.html`, only on `http(s)`.

### Development servers and stale files

`python serve.py` is a static server like `python -m http.server`, but it adds `Cache-Control: no-store` so the browser can't show an old copy of a script. If the app seems to ignore your edit: hard-reload (Ctrl+Shift+R), or DevTools → Application → Service Workers → Unregister, and Clear storage if needed. **99 % of "my change didn't work" in this project was a cached file.**

### The single-file build

`python build-standalone.py` reads `index.html`, inlines `styles.css`, `app.css` and every `js/*.js` it finds in `<script src="js/…">` tags (in order), removes the manifest link and service-worker registration, and writes `homestead-planner-standalone.html`. Re-run it after code changes if you want that file current.

### Toward the App Store

The app can be wrapped by **Capacitor** (a native shell that hosts this web app). iOS builds require macOS + Xcode + an Apple Developer account; from Windows use a cloud Mac build service. Before submitting you would also want: user accounts + cloud sync (today data is per-browser), a privacy policy, store screenshots, and replacing public-API usage with keys/limits that suit your traffic.

---

## Lesson 15: Recipes

Each recipe lists the files to touch in order. After any edit: hard-reload, then watch the console for errors.

### 1. Add a new crop

1. **`js/03-data.js`**: add a line to `APP.data.crops`:
   `crop('radish','Radish','Brassica', 0.1, 4, 2, 28, -21, false, true, true),`
   (arguments: id, name, family, yield lb/plant, lb eaten per person per year, spacing in, days to maturity, sow offset from frost, frost tender?, cool season?, heat sensitive?). Then add `radish:'part'` to `APP.data.shadeProfiles`.
2. **`js/03-plants.js`**: add `radish:'🌱'` to `P.emoji`; a `P.harvestDays.radish`, `P.rowIn.radish`, `P.depthIn.radish`; neighbours in the `good`/`bad` tables (pairs only need listing once).
3. **`js/04-grow-guide.js`**: add a pH range in `G.phRanges` (default `[6,7]` if omitted).
4. Optional: `P.indoorWeeks.radish` only if it is transplanted (it isn't).
5. **Check:** open Plants → search "Radish"; add it to the plan; tap it.

### 2. Add a pest or disease

In `js/03-plants.js`, add an object to `P.problems`:

```js
{ id:'cutworm', type:'pest', emoji:'🐛', name:'Cutworms', affects:['tomato','pepper','Brassica'],
  season:'Spring, on seedlings', symptoms:'…', confirm:'…', control:'…', prevent:'…' }
```

It appears in the Plants tab list, in matching crops' "Pests & diseases" tab, and is counted by the "only things that affect my plan" filter.

### 3. Change the frost thresholds (36/32/28 °F)

`js/09-app.js`, in `A.renderHomeAlerts`: the `n.min <= 32 / <= 36 / <= 28` comparisons and the `frost-strip` class names. The CSS for the colored nights is `.fs-night.frost/.freeze/.hard` in `app.css`. The legend text is in the same function.

### 4. Change when seeds are started or how long harvest lasts

`js/03-plants.js`: `P.indoorWeeks` and `P.harvestDays`. These feed `S.phases`, so timelines, Gantt, tasks and the month chart all follow.

### 5. Change the prep checklist (add "build a cold frame")

`js/04-season.js`, `S.roadmap`: add a `T('coldframe', 'prep', 'Build a cold frame', 'detail…', add(F, -30), add(F, -10));` next to the other `T(...)` lines. It shows in the Gantt, the Season list and the Home tasks automatically. Task ids are `road-<key>-<year>`, which is how "done" is remembered.

### 6. Change colors or fonts

`app.css` tokens at the top (`--green`, `--surface`, …). For the accent gradient change `--accent`. For chart palette colors edit `C.theme`/`C.familyColors` in `js/07-charts.js`.

### 7. Add a new screen/tab

1. `index.html`: add a nav button in `<nav class="app-tabs">` with `data-app-tab="mytab"`, and a container (a new `data-plan-view="mytab"` stack inside `#plan-workspace`).
2. `99-controller.js`: add `'mytab'` to the `workspaceActive` logic in `C.activateTab` (and `C.syncWorkspace`); add a title in `A.titles` (`09-app.js`).
3. Render into your container from `A.render()` (or your own `A.renderMyTab`).
4. CSS: the nav grid is `grid-template-columns: repeat(5, 1fr)`; change to 6 (and see how crowded it feels; the ⋯ menu is the better home for secondary screens).

### 8. Add a new saved setting

1. `00-core.js`: add the default into `APP.state.inputs`.
2. `99-controller.js`: in `normalizeInputs` add `i.myThing = i.myThing === undefined ? default : i.myThing;` so old saves work.
3. Read/write it where it is used. If it is a form field: add the element to `index.html`, add its id to `ids` in `01-dom.js`, set it in `renderInputs`, read it in `capture`.
4. If it should affect the plan: use it inside `05-model.js` and it will recalculate through `C.generate`.

### 9. Add a KPI card to Home

`js/09-views.js`, in `V.kpis`, add another `V.kpiCard({ icon:'…', label:'…', value:'…', sub:'…', tone:'good|warn|bad' })` to the array. The grid is 4 columns on wide screens, 2 on narrow.

### 10. Add a new chart

1. `index.html`: a `<canvas id="my-chart">` and a fallback `<div id="my-chart-fallback" class="chart-fallback">`.
2. `01-dom.js`: add both ids to `ids`.
3. `07-charts.js`: write `C.myConfig = function (plan) { C.refreshTheme(); return { type:'bar', data:{…}, options:{…} }; }`.
4. `99-controller.js`: in `C.renderCharts`, add a line to the `specs` array: `['my','my-chart', ch.myConfig(p), function(){ return ch.fallbackBars(labels, values, 'unit'); }]`.

### 11a. Tune tree detection

`js/04-trees.js`: the `SENS` table (brightness and texture limits), the `darkConifer` line in `T.detect` (colour/texture rule for near-black evergreens), `opts.minDiameterFt` (8 ft) and `opts.maxDiameterFt` (34 ft), the crown cap (300) and the height guess in `T.scan` (`10 + 1.2 × diameter`). Margin choices are the `<option>`s of `#scan-margin` in `index.html`. After a change, run a scan and press **Show what the scan saw** to see the effect; the `T.detect` function can also be called from the console with a synthetic image (that is how the dark-conifer rule was tested).

### 11. Change a guided-tour step or help text

`js/09-help.js`: edit `H.steps` (`sel` is any CSS selector) and `H.topics`.

### 12. Add a layout object type (e.g., "Pond")

`js/04-layout.js`: add to `L.types` (`pond:{label, icon, color, fill, width, height}`); `index.html`: add an `<option value="pond">` to `#layout-object-type`; if it should cast a shadow or have a height, add a default to `S.heights` in `04-sun.js`.

### 13. Call a new web service

Add a function in `04-climate.js` using `N.fetchJson(url)`; call it from the controller, always with a `.catch` that shows a friendly message. Check the service allows browser (CORS) requests. If it needs an API key, **do not put secrets in this front-end code**; anyone can read them. Use a small server for that.

### 14. Change planning rules (quantities)

`js/05-model.js`: `M.requiredPlants`, `M.requiredArea`, `M.cropRows` (sow/harvest formulas). Then check `S.window` in `04-season.js` (it mirrors the default sow rule for the "ideal window") so the two stay consistent.

---

## Lesson 16: Debugging toolbox

### The console is your REPL

Everything is on `window.APP`. With the app open, press F12 → Console:

```js
APP.state.inputs.beds                       // the beds
APP.state.results.plan.cropRows[0]          // the first crop's calculated row
APP.controller.computeSun().items           // per-bed sun hours
APP.sun.position(38, '2026-06-21', 12)      // {alt, az} at solar noon
APP.season.roadmap(APP.state.results.plan, APP.state.inputs).tasks
APP.controller.generate('manual test')      // recompute and repaint
JSON.parse(localStorage.getItem('homestead-planner-v1'))   // what is saved
```

You can *call functions with fake data* too. `APP.model.buildPlan` is pure, so you can feed it a modified copy of the inputs.

### Run the checker before you commit

```text
python tools/check.py
```

It is a small script (`tools/check.py`) that catches the quiet mistakes this kind of project is prone to:

- a JavaScript **syntax error** in any file (needs Node.js installed);
- a handler wired in `C.bind()` (like `C.layoutPointerDown`) that is **never defined**; the browser ignores that silently, so a feature just stops working;
- `D['some-id']` used in the controller but missing from the `ids` list in `01-dom.js`, or listed there but missing from `index.html`;
- a `js/` file that `index.html` doesn't load, or that is missing from the offline list in `sw.js`.

It prints `All checks passed.` or a list of problems. It does not replace clicking through the app, but it takes a second and it catches exactly the kind of bug that is invisible until a user hits it.

### A debugging routine

1. **Reproduce** and read the red error in the console. The file and line link points at the failing line.
2. **Is it a stale file?** Hard-reload; if the line number doesn't match your editor, you are running old code.
3. **`undefined` errors** usually mean: a load-order problem (Lesson 3), an element id missing from `ids` in `01-dom.js` (Lesson 9), or a field missing in older saved data (`normalizeInputs`).
4. **Nothing happens when you click:** is the listener attached (is the element created after `bind()` ran? use delegation), is the `id` spelled the same in HTML and JS, is the element hidden/covered by another (`z-index`)?
5. **Page looks wrong:** DevTools → Elements → pick the element → the Styles panel shows which rule wins and which are crossed out.
6. **Breakpoints:** Sources tab → open a file → click a line number. Reload and step with F10/F11. Easier than `console.log` once you are used to it.

### Real bugs from this project's history (and what they teach)

| Symptom | Cause | Lesson |
|---|---|---|
| "My edit does nothing" | browser/service-worker cache served an old file | use `serve.py`, hard-reload |
| Chart lines jumping during an animation | re-creating a chart on every frame | only re-render when inputs change |
| Console: `this._fn is not a function` | Chart.js animating a gradient colour | disable colour animation |
| A button floating at the top of the page | two features used the same CSS class | search class names before reusing |
| A bed turned 90° after editing | bed `width/length` vs box `width/height` mapped inconsistently | one conversion point (`reconcileBeds`) |
| Spotlight in the tour misplaced | page used smooth scrolling while measuring | `scrollTo({behavior:'instant'})` |
| A Python patch silently not applied | file line-endings differed | verify edits by reading the file back |
| Dragging objects on the layout stopped working, with **no error** | five functions were deleted by a large find-and-replace that cut a block of code out; the event wiring ignored the now-missing handlers | run `python tools/check.py`; test every interaction you touch near, not only the one you changed |

---

## Lesson 17: Practice exercises

Each exercise builds a skill used elsewhere in the app. Try them in order. Hints follow each.

1. **Warm-up: change the app bar subtitle.** Make it also show the planning year (e.g., `Charlottesville, VA · zone 7b · 2027`).
   *Hint:* `A.onTab` in `09-app.js` builds `sub`; the year is `inputs().year`.
2. **Add a crop: Radish** (Recipe 1). Confirm it appears in the library and can be added to a bed.
3. **Add a pest: Cutworms** (Recipe 2). Confirm it shows under tomato's Pests & diseases.
4. **Change a threshold.** Make "frost possible" trigger at ≤ 38 °F instead of 36.
   *Hint:* two places in `A.renderHomeAlerts` plus the strip class logic.
5. **Add a checklist item** "Sharpen tools" to the roadmap, 3 weeks before the first planting action (Recipe 5).
6. **Add a KPI card** "Beds planted this month" on Home.
   *Hint:* `V.kpis` receives `plan`; use `S.phases` and the month logic from `activeInMonth` in `09-app.js`.
7. **Add a setting** "Hide completed tasks" (Recipe 8) and respect it in `A.renderHomeTasks`.
8. **A new warning rule** in `06-analytics.js`: warn if any bed is more than 90 % full.
   *Hint:* `plan.bedRows[i].usedSqFt / areaSqFt`.
9. **Make "Casts a shadow" default ON for sheds** (small change, big understanding).
   *Hint:* `S.shadowOn` in `04-sun.js`; think about whether it should be a type default or a stored value.
10. **Stretch:** add a "Notes" box to each bed that is saved and shown on the bed tile.
    *Hint:* `inputs.beds[i].notes`; edit in the Setup bed editor (`views.bedEditor` + `bedEdit`) or in a sheet; show it in `A.renderBeds`; remember `U.escape`.

---

## Lesson 18: Known rough edges

An honest list, so you can plan refactors rather than be surprised.

1. **`99-controller.js` is very large** (500 dense lines, 100+ functions). Splitting into modules (`controller/onboarding.js`, `controller/layout.js`, `controller/sun.js`…) would help readability.
2. **Very long lines.** Running a formatter such as Prettier over the code would make it far more readable (accept one big "formatting" commit).
3. **Layered CSS with `!important`.** `styles.css` has appended layers that fight with each other, and `app.css` overrides them with higher specificity. A cleanup pass could merge them into one token-based stylesheet and delete the dead rules.
4. **Global namespace, load-order dependence.** ES modules (`import`/`export`) with a bundler like Vite would make dependencies explicit and catch typos at build time.
5. **HTML built with string concatenation.** Fine at this size, but template literals (backticks) or a tiny templating helper would reduce quoting mistakes. Always keep `U.escape` for user text.
6. **No automated tests.** The model and sun engine are pure functions and would be easy to test (for example, "at solar noon on the equinox at 38°N the altitude is about 52°"). A small test file run with Node would catch regressions.
7. **Element-id registry** (`ids` in `01-dom.js`) and a few direct `document.getElementById` calls coexist. Pick one approach per file.
8. **Data lives only in one browser.** There is no sync or login. That is the biggest step between this and a store-ready product.
9. **Climate/weather depend on third-party free services** with no SLA. For a public product you will want your own backend or paid provider with caching.
10. **Satellite tree detection is a heuristic.** It is good enough to be useful, not survey-grade. Heights are guesses.

If you refactor, do it **one file at a time**, keep the app working after each step, and re-test the beds↔layout sync and the sun animation (they touch the most code).

---

## Lesson 19: Glossary

- **IIFE**: Immediately Invoked Function Expression, `(function(){…}())`. Creates a private scope.
- **Namespace**: one object (`APP`) that holds many related things so you don't pollute the global scope.
- **DOM**: the live tree of page elements JavaScript can read and change.
- **`innerHTML`**: set an element's contents from an HTML string. Replaces children; their listeners are lost.
- **Event delegation**: one listener on a parent that handles clicks on many (current or future) children.
- **`data-*` attribute**: custom data on an element: `<b data-plant="tomato">` → `el.dataset.plant`.
- **Debounce**: wait until activity stops for N ms before running (avoids recalculating on every keystroke).
- **Promise / `fetch`**: a value that arrives later; `.then()` handles success, `.catch()` failure.
- **`localStorage`**: simple key/value storage in the browser, per site, persists across reloads.
- **CORS**: browser rule about which sites may read another site's responses; map tiles/APIs here allow it.
- **Service worker**: a background script that can intercept network requests (offline support).
- **PWA**: web app that can be installed (manifest + service worker + HTTPS).
- **CSS custom property**: `--green: #3d8b5a;` used as `var(--green)`. Can change at runtime and per theme.
- **Specificity**: CSS's rule for which selector wins; `!important` overrides it.
- **SVG**: vector graphics in markup; used for the neighbour graph, sun compass and shadows.
- **Canvas**: a bitmap you draw on with JavaScript; used for charts and the shade heat map.
- **Convex hull**: the smallest convex polygon containing a set of points; used to form shadow shapes.
- **ISO date**: `YYYY-MM-DD`, sorts correctly as text.
- **Nearest neighbour**: classify a new item by finding the most similar stored example and copying its label.
- **Smoke test**: a quick check that the main paths still work after a change (here: `tools/check.py` plus clicking through the main screens).
- **Frost date 50 % / 10 %**: typical date, and a "safe" date with about a 10 % chance of frost after (spring) or before (fall).
- **Solar time**: time measured by the sun (12:00 = sun due south), used to avoid time-zone/daylight-saving lookups.
- **Azimuth / altitude**: the sun's compass direction / angle above the horizon.

---

## Appendix: function index by file

Generated from the source; each line lists the functions a file defines on its namespace (`APP.<namespace>.<name>`). Regenerate this list when you add functions.

**`js/00-core.js`** (`APP.core/dom`): defines `APP`, `APP.config`, `APP.state`, `APP.setState`, `APP.log`.

**`js/01-dom.js`** (`APP.core/dom`): `init`, `on`, `onAll`, `html`, `text`, `value`, `checked`, `attr`, `show`, `className`, `classToggle`, `closestData`, `bedEditInfo`, `currentData`, `targetData`, `relativePointer`, `onDocument`, `prevent`, `fileFromEvent`, `canvasContext`, `setScanOverlay`, `renderPropertyMap`, `ready`, `onWindowError`, `onWindow`, `isOnline`, `getCurrentPosition`, `scrollTop`, `scrollToId`, `download`, `readFile`

**`js/02-utils.js`** (`APP.utils`): `num`, `clamp`, `round`, `escape`, `slug`, `uid`, `parseDate`, `isoDate`, `addDays`, `formatDate`, `monthName`, `csv`, `sum`, `groupCount`, `deepCopy`, `debounce`, `safeJson`

**`js/03-data.js`** (`APP.data`): (data tables, no functions)

**`js/03-plants.js`** (`APP.plants`): `icon`, `neighbours`, `problemsFor`

**`js/04-climate.js`** (`APP.network`): `available`, `fetchJson`, `placeByZip`, `zoneByZip`, `weather`, `frostDates`, `profileByZip`, `addressProfile`, `profileByCoordinates`, `recommend`

**`js/04-grow-guide.js`** (`APP.growGuide`): `season`, `light`, `discover`, `discoverHtml`, `careProfile`, `densityLabel`, `careHtml`, `compatibility`, `squareFootHtml`, `cropPhRange`, `companionAdviceHtml`, `phProjection`, `phHtml`, `soilRows`, `soilRisks`, `flowerRows`, `flowersHtml`, `tasks`, `taskHtml`, `taskSummary`, `weatherAlert`, `gardenSpacesHtml`, `featureAuditHtml`

**`js/04-layout.js`** (`APP.layout`): `defaultState`, `definition`, `newObject`, `object`, `shadowSvg`, `heatCanvas`, `canvas`, `legend`, `inspector`, `summary`, `shadeAnalysis`

**`js/04-season.js`** (`APP.season`): `cropById`, `frac`, `monthOf`, `phases`, `ruleSow`, `window`, `assess`, `monthFlags`, `monthStripHtml`, `timelineHtml`, `roadmap`, `taskState`, `ganttHtml`, `roadmapGantt`, `monthlyDetail`

**`js/04-sun.js`** (`APP.sun`): `heightOf`, `shadowOn`, `castsShadow`, `isTree`, `leafFactor`, `weight`, `grow`, `project`, `dayOfYear`, `declination`, `daylight`, `position`, `shadows`, `bedsSun`, `bedSun`, `keyDates`, `growDates`, `latitude`, `bedSummary`, `yearDates`, `analyze`, `inPeriod`, `gridAverage`, `bedAverage`, `bedMonthly`, `bedWindow`, `impact`, `bestSpot`

**`js/04-trees.js`** (`APP.trees`): `isScanned`, `ensureMargin`, `clear`, `fetchImagery`, `pack`, `teachLoad`, `teachSave`, `teachClear`, `detect`, `previewUrl`, `fetchOsm`, `osmObjects`, `applyBrush`, `scan`

**`js/05-model.js`** (`APP.model`): `validateCatalog`, `people`, `bedArea`, `requiredPlants`, `requiredArea`, `rotationConflict`, `assignBeds`, `cropRows`, `harvestRows`, `flock`, `gardenTimeline`, `buildPlan`

**`js/06-analytics.js`** (`APP.analytics`): `evaluate`, `bedName`, `monthCounts`, `auditSummary`

**`js/07-charts.js`** (`APP.charts`): `familyColor`, `refreshTheme`, `applyDefaults`, `destroy`, `areaConfig`, `monthSeries`, `calendarConfig`, `familyData`, `familyConfig`, `bedData`, `bedConfig`, `yearConfig`, `render`, `fallbackBars`

**`js/08-tables.js`** (`APP.tables`): `table`, `cropPlan`, `bedPlan`, `calendar`, `flock`, `harvests`, `coopTimeline`, `csvRows`

**`js/09-app.js`** (`APP.app`): `themePref`, `applyTheme`, `setTheme`, `syncThemeButtons`, `openMore`, `onTab`, `forecast`, `renderHomeAlerts`, `renderHomeTasks`, `renderBeds`, `openAdd`, `renderAddResults`, `renderSeason`, `renderRoadmap`, `renderLibrary`, `renderPests`, `affectsText`, `openProblem`, `pseudoRow`, `openPlant`, `refreshPlant`, `findBar`, `plantHtml`, `graphHtml`, `togglePlant`, `addToBed`, `confirmDate`, `idealDate`, `completeTask`, `render`, `init`

**`js/09-help.js`** (`APP.help`): `seen`, `markSeen`, `start`, `stop`, `go`, `render`, `place`, `openSheet`, `offer`, `init`

**`js/09-views.js`** (`APP.views`): `cropPicker`, `bedEditor`, `kpiCard`, `nextEvent`, `kpis`, `upNext`, `dashSun`, `dashFindings`, `findings`, `audit`, `auditSummary`, `onboardingCrops`, `onboardingReview`, `liveClimate`, `climateRecommendations`, `flockAdvice`, `harvestOptions`, `harvestSummary`, `shadeReport`, `sunColor`, `yearSummary`, `yearHeat`, `yearCrops`, `yearImpact`, `yearSpots`

**`js/10-storage.js`** (`APP.storage`): `save`, `load`, `clear`

**`js/99-controller.js`** (`APP.controller`): `init`, `normalizeInputs`, `renderInputs`, `renderPickers`, `renderClimateNote`, `applyFrost`, `autoFrost`, `setNetworkStatus`, `renderLiveClimate`, `lookupAddress`, `lookupOnline`, `useDeviceLocation`, `applyRecommendations`, `networkChanged`, `guideFilters`, `renderGuide`, `bind`, `scanSurroundings`, `clearScanned`, `bindSun`, `saveSoilPh`, `addFlowerStrip`, `toggleGuideCrop`, `addGardenSpace`, `gardenSpaceAction`, `careSelectionChanged`, `savePlantNote`, `toggleGuideTask`, `birdStageChanged`, `syncWorkspace`, `switchTab`, `activateTab`, `sunState`, `layoutKey`, `computeSun`, `computeYear`, `cropFit`, `yearModel`, `heatColor`, `paintHeat`, `shadeLegend`, `renderYear`, `fmtHour`, `compassName`, `sunReadout`, `renderLayout`, `sunControlsChanged`, `sunPreset`, `sunPlay`, `mapObjectMoved`, `mapObjectSelected`, `mapTrace`, `mapAddTree`, `confirmAddTree`, `applyScanMask`, `toggleScanMask`, `brushState`, `syncBrushPanel`, `brushClick`, `renderTeach`, `forgetTeach`, `mapSetCenter`, `syncMapObjects`, `addLayoutObjectAt`, `saveLayout`, `bedObject`, `freeSpot`, `newBedFromObject`, `dropBed`, `reconcileBeds`, `sunMap`, `addLayoutObject`, `syncLayoutBeds`, `resetLayout`, `resizeProperty`, `layoutPointerDown`, `layoutPointerMove`, `layoutPointerUp`, `layoutFieldChange`, `layoutInspectorAction`, `startExperience`, `openOnboarding`, `closeOnboarding`, `skipOnboarding`, `syncOnboardingFields`, `renderOnboardingClimate`, `onboardingLookup`, `setOnboardingStep`, `captureOnboarding`, `onboardingNext`, `onboardingBack`, `onboardingProfile`, `onboardingCropChange`, `finishOnboarding`, `buildBeds`, `buildLayout`, `capture`, `validate`, `generate`, `renderResults`, `todayIso`, `renderDashboard`, `renderCharts`, `renderAudit`, `cropChange`, `addBed`, `removeBed`, `bedEdit`, `cropParamChange`, `addHarvest`, `deleteHarvest`, `setPlanYear`, `recordSeason`, `assignmentChange`, `exportTable`, `exportAudit`, `exportPlan`, `importPlan`, `reset`, `message`

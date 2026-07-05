# 🌍 Geo Lab

A modular geospatial analysis gallery built with **React + Vite**. Each analysis is self-contained in its own folder, using whichever map technology you choose (Leaflet, Mapbox, Deck.gl, Cesium, etc.).

- **Tech stack:** React 18 · Vite · React Router DOM · Zero map dependencies
- **Add new analyses** by editing a single config file 🪄

---

## Quick Start

### 1. Install dependencies

```bash
cd geolab
npm install
```

### 2. Launch development server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) 🚀

### 3. Build for production

```bash
npm run build      # output → dist/
npm run preview    # test the production build locally
```

---

## Adding a New Analysis (3 steps)

### Step 1 — Register it in the gallery config

Edit **`src/config/analyses.js`** and add an entry:

```javascript
{
  id: 'elevation',                     // unique slug → appears in URL /elevation
  title: 'Elevation Profile Explorer', // card title
  description: '…',                    // subtitle
  tags: ['topography', 'profile'],     // optional categories
  path: '/elevation',                  // route
  screenshot: '/assets/screenshots/elevation.png', // place your image here
  colors: { accent: '#a55eea', gradient: ['#a55eea', '#6600cc'] },
},
```

### Step 2 — Create the folder structure

```
src/analyses/
└── elevation/              ← new folder matches id above
    ├── ElevationPage.jsx   ← your React component(s)
    ├── ElevationLayer.jsx
    └── package.json        ← optional: per-analysis dependencies
        { "dependencies": { "maplibregl": "^3.x" } }
```

### Step 3 — Replace the placeholder page

Update **`src/App.jsx`** to render your real component instead of `PlaceholderPage`:

```jsx
{/* Inside <Routes> */}
<Route path="/heatmap" element={<HeatmapPage />} />
<Route path="/elevation" element={<ElevationPage />} />
```

Place your map, data-fetching, and any library imports inside that folder — **completely isolated** from other analyses.

---

## Project Structure

```
geolab/
├── public/                          ← static assets (screenshots, icons)
│   └── assets/screenshots/          ← add your card images here
├── src/
│   ├── config/
│   │   └── analyses.js              ← ⭐ Single source of truth for the gallery
│   ├── components/
│   │   ├── AnalysisCard.jsx/.css    ← re-usable gallery card
│   │   └── …
│   ├── pages/
│   │   ├── HomePage.jsx/.css        ← gallery landing page
│   │   ├── PlaceholderPage.jsx/.css ← temporary route pages (→ your implementations)
│   │   └── analyses/                ← self-contained analysis apps (one folder each)
│   ├── App.jsx                      ← router wiring
│   ├── main.jsx                     ← app entrypoint
│   └── index.css                    ← global styles
├── package.json
└── README.md                        ← you are here
```

---

## Config Reference — `src/config/analyses.js`

| Field        | Type     | Required | Description                                  |
|:-------------|:---------|:--------:|:---------------------------------------------|
| `id`         | string   | ✅       | Unique identifier (also the URL slug)        |
| `title`      | string   | ✅       | Displayed as card heading                    |
| `description`| string   | ✅       | Card subtitle                                |
| `tags`       | string[] | ❌       | Category badges (`['demographics', 'core']`) |
| `path`       | string   | ✅       | URL route (e.g. `/heatmap`)                  |
| `screenshot` | string   | ✅       | Path relative to `public/`                    |
| `colors`     | object   | ❌       | `{ accent: '#hex', gradient: ['#c1', '#c2'] }` — defaults are neutral grey |

---

## Example: Adding "Choropleth" tomorrow

```bash
# 1. Take a screenshot, save to
open public/assets/screenshots/choropleth.png
```

```js
// 2. Append in src/config/analyses.js
{
  id: 'choropleth',
  title: 'Choropleth Mapper',
  description: 'Color-coded region analysis using GeoJSON boundaries',
  tags: ['boundaries', 'gejson'],
  path: '/choropleth',
  screenshot: '/assets/screenshots/choropleth.png',
  colors: { accent: '#f7b731', gradient: ['#f7b731', '#fc5c65'] },
},
```

The card instantly appears in the gallery. Build out `src/analyses/choropleth/` at your own pace — nothing else needs to change until you're ready.

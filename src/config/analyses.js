/**
 * Analysis Registry
 * =================
 * To add a new analysis:
 * 1. Create a folder in src/analyses/{name}/
 * 2. Add an entry below with all required fields
 * 
 * Fields:
 *   - id: unique identifier (used in URL)
 *   - title: display name
 *   - description: short subtitle on the card
 *   - tags: category labels (optional)
 *   - path: URL route (/<id>)
 *   - screenshot: path to screenshot image (relative to this file via URL)
 *   - colors: optional accent colors for card hover effects
 */

export const ANALYSIS_CONFIG = [
  {
    id: 'earthquakes',
    title: 'Global Earthquake Monitor',
    description:
      'Significant earthquakes worldwide — rendered in real time with deck.gl. Powered by USGS.',
    tags: ['seismology', 'realtime', 'deckgl'],
    path: '/earthquakes',
    screenshot: new URL('../analyses/earthquakes/preview.png', import.meta.url).href,
    colors: { accent: '#ff4d6a', gradient: ['#ff4d6a', '#c9184a'] },
  },
]

export const ANALYSIS_ROUTES = ANALYSIS_CONFIG.map((a) => ({
  id: a.id,
  path: a.path,
}))

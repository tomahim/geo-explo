import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { DeckGL } from '@deck.gl/react'
import { MapView } from '@deck.gl/core'
import { BitmapLayer, GeoJsonLayer } from '@deck.gl/layers'
import ScaledRadiusColumnLayer from './ScaledRadiusColumnLayer'
import { TileLayer } from '@deck.gl/geo-layers'
import './EarthquakesFeedSelector.css'

// ─── Feed configuration ──
const PERIODS = [
  { id: 'hour',  label: 'Past Hour' },
  { id: 'day',   label: 'Past Day' },
  { id: 'week',  label: 'Past 7 Days' },
  { id: 'month', label: 'Past 30 Days' },
]

const DEFAULT_PERIOD = PERIODS[3]
const MAG_RANGE_DEFAULT = [0, 10]

function feedSuffix(min) {
  if (min >= 4.5) return '4.5'
  if (min >= 2.5) return '2.5'
  if (min >= 1.0) return '1.0'
  return 'all'
}

function feedUrl(minMag, period) {
  return `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feedSuffix(minMag)}_${period.id}.geojson`
}

// ─── Basemaps ──
const BASEMAPS = [
  { id: 'satellite', label: 'Satellite', url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
  { id: 'light', label: 'Light', url: 'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png' },
  { id: 'dark', label: 'Dark', url: 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png' },
  { id: 'dark-nolabels', label: 'Dark (no labels)', url: 'https://a.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}.png' },
  { id: 'streets', label: 'Streets', url: 'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png' },
  { id: 'topo', label: 'Topographic', url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png' },
  { id: 'osm', label: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' },
]
const PERIOD_DURATIONS = { hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6 }
const TICK_SPEEDS = { hour: 6e4, day: 36e5, week: 864e5, month: 864e5 } // ms advanced per tick (1s)

// ─── Magnitude → color + radius ──
function getMagColor(mag) {
  if (mag >= 7) return [180, 23, 68]
  if (mag >= 6) return [255, 23, 68]
  if (mag >= 5) return [255, 77, 28]
  if (mag >= 4.5) return [255, 191, 0]
  if (mag >= 4) return [51, 210, 70]
  if (mag >= 3) return [38, 166, 222]
  return [91, 43, 249]
}

// ─── Basemap Selector ──
function BasemapSelector({ basemaps, selected, onSelect }) {
  return (
    <div className="eq-selector">
      <select value={selected} onChange={(e) => onSelect(e.target.value)}>
        {basemaps.map((bm) => (
          <option key={bm.id} value={bm.id}>{bm.label}</option>
        ))}
      </select>
    </div>
  )
}
function PeriodSelector({ periods, selected, onSelect }) {
  return (
    <div className="eq-selector">
      <label>Period:</label>
      <select value={selected.id} onChange={(e) => onSelect(periods.find((p) => p.id === e.target.value))}>
        {periods.map((p) => (
          <option key={p.id} value={p.id}>{p.label}</option>
        ))}
      </select>
    </div>
  )
}

// ─── Magnitude Filter + Legend ──
function MagnitudeFilter({ range, onChange }) {
  const [min, max] = range
  const MAG_LABELS = [2, 4, 5, 6, 7]

  return (
    <div className="eq-mag-filter">
      <div className="mf-header">
        <span className="mf-label">Magnitude</span>
        <span className="mf-value">{min.toFixed(1)} – {max.toFixed(1)}</span>
      </div>
      <div className="mf-track-wrap">
        <div className="mf-track-bg" />
        <div className="mf-dimmer mf-dimmer-left" style={{ width: `${(min / 10) * 100}%` }} />
        <div className="mf-dimmer mf-dimmer-right" style={{ width: `${((10 - max) / 10) * 100}%` }} />
        <input
          type="range" min={0} max={10} step={0.1}
          value={min}
          onChange={(e) => {
            const v = parseFloat(e.target.value)
            onChange([Math.min(v, max - 0.1), max])
          }}
          className="mf-input mf-input-min"
        />
        <input
          type="range" min={0} max={10} step={0.1}
          value={max}
          onChange={(e) => {
            const v = parseFloat(e.target.value)
            onChange([min, Math.max(v, min + 0.1)])
          }}
          className="mf-input mf-input-max"
        />
      </div>
      <div className="mf-labels">
        <span>M0</span>
        {MAG_LABELS.map((m) => <span key={m}>M{m}</span>)}
        <span>M10</span>
      </div>
    </div>
  )
}

// ─── Tooltip ──
function EarthquakeTooltip({ feature, x, y }) {
  if (!feature) return null
  const mag = feature.properties?.magnitude ?? feature.properties?.mag ?? '?'
  const place = feature.properties?.place ?? 'Unknown location'
  const time = feature.properties?.time ? new Date(feature.properties.time).toLocaleString() : '?'
  const depth = feature.geometry?.coordinates?.[2] ?? '?'

  return (
    <div className="eq-tooltip" style={{ position: 'fixed', left: x + 14, top: y + 14 }}>
      <div className="tt-mag" style={{ color: `rgb(${getMagColor(mag).join(',')})` }}>
        M{mag}
      </div>
      <div className="tt-place">{place}</div>
      <div className="tt-time">{time}</div>
      <div className="tt-depth">Depth: {depth} km</div>
    </div>
  )
}

// ─── Sidebar ──
function EqSidebar({ feature, onClose }) {
  if (!feature) return null
  const p = feature.properties || {}
  const mag = p.magnitude ?? p.mag ?? '?'
  const place = p.place ?? 'Unknown location'
  const time = p.time ? new Date(p.time).toLocaleString() : '?'
  const depth = feature.geometry?.coordinates?.[2] ?? '?'
  const url = p.url || p.detail || '#'
  const tsunami = p.tsunami
  const status = p.status
  const sig = p.sig

  return (
    <div className="eq-sidebar">
      <button className="eq-sidebar-close" onClick={onClose}>✕</button>
      <div className="eq-sidebar-scroll">
        <div className="eq-sidebar-mag" style={{ color: `rgb(${getMagColor(mag).join(',')})` }}>
          M{mag}
        </div>
        <h3 className="eq-sidebar-place">{place}</h3>
        <div className="eq-sidebar-row"><span>Time</span><span>{time}</span></div>
        <div className="eq-sidebar-row"><span>Depth</span><span>{depth} km</span></div>
        {sig != null && <div className="eq-sidebar-row"><span>Significance</span><span>{sig}</span></div>}
        {status && <div className="eq-sidebar-row"><span>Status</span><span>{status}</span></div>}
        {tsunami != null && <div className="eq-sidebar-row"><span>Tsunami</span><span>{tsunami ? 'Yes ⚠️' : 'No'}</span></div>}
        {url !== '#' && (
          <a href={url} target="_blank" rel="noreferrer" className="eq-sidebar-link">
            View on USGS ↗
          </a>
        )}
      </div>
    </div>
  )
}

// ─── Top Quakes List ──
function TopQuakes({ data, onClose, onSelect }) {
  const sorted = useMemo(() => {
    if (!data || data.length === 0) return []
    return [...data]
      .sort((a, b) => {
        const ma = a.properties?.magnitude ?? a.properties?.mag ?? 0
        const mb = b.properties?.magnitude ?? b.properties?.mag ?? 0
        return mb - ma
      })
      .slice(0, 50)
  }, [data])

  return (
    <div className="eq-toplist">
      <button className="eq-toplist-close" onClick={onClose}>✕</button>
      <div className="eq-toplist-header">Top 50 by Magnitude</div>
      <div className="eq-toplist-scroll">
        {sorted.map((f, i) => {
          const mag = f.properties?.magnitude ?? f.properties?.mag ?? 0
          const place = f.properties?.place ?? 'Unknown'
          const time = f.properties?.time ? new Date(f.properties.time).toLocaleString() : ''
          return (
            <div key={f.id || i} className="eq-toplist-row" onClick={() => onSelect(f)}>
              <span className="eq-toplist-rank">#{i + 1}</span>
              <span className="eq-toplist-mag" style={{ color: `rgb(${getMagColor(mag).join(',')})` }}>
                M{mag}
              </span>
              <div className="eq-toplist-info">
                <span className="eq-toplist-place">{place}</span>
                <span className="eq-toplist-time">{time}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── About Modal ──
function AboutModal({ onClose }) {
  return (
    <div className="eq-modal-overlay" onClick={onClose}>
      <div className="eq-modal" onClick={(e) => e.stopPropagation()}>
        <button className="eq-modal-close" onClick={onClose}>✕</button>
        <h3>About this Map</h3>
        <div className="eq-modal-body">
          <p>
            <strong>Data source:</strong>{' '}
            <a href="https://earthquake.usgs.gov/" target="_blank" rel="noreferrer">USGS Earthquake Hazards Program</a>
          </p>
          <p>
            Earthquakes are fetched from the{' '}
            <a href="https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php" target="_blank" rel="noreferrer">
              USGS GeoJSON Feed
            </a>, which provides real-time earthquake data from the Advanced National Seismic System (ANSS).
          </p>
          <p>
            <strong>Update frequency:</strong> The feed updates every minute for the past-hour feed,
            every 5 minutes for the past-day view, and at varying intervals for longer periods.
            This page fetches data on page load and does not auto-refresh.
          </p>
          <p>
            <strong>Magnitude:</strong> Color scale ranges from blue (M2) to red (M7+).
            Column height in 3D mode is proportional to magnitude. The elevation is doubled
            for M6+ events to make them stand out.
          </p>
          <p>
            <strong>Timeline player:</strong> Use the player at the bottom to scrub through time
            and see how earthquakes unfold. Click play for an animated view.
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Time Slider ──
function TimeSlider({ startTime, endTime, playTime, isPlaying, onPlay, onPause, onScrub }) {
  const ratio = (playTime - startTime) / (endTime - startTime)

  return (
    <div className="eq-timebar">
      <div className="tb-time">
        {new Date(playTime).toLocaleString(undefined, {
          year: 'numeric', month: 'short', day: 'numeric',
          hour: 'numeric', minute: '2-digit'
        })}
      </div>
      <div className="tb-row">
        <button className="tb-btn" onClick={isPlaying ? onPause : onPlay}>
          {isPlaying ? '⏸' : '▶'}
        </button>
        <div className="tb-track-wrap">
          <input
            type="range" min={0} max={1} step={0.001}
            value={ratio}
            onChange={(e) => onScrub(startTime + parseFloat(e.target.value) * (endTime - startTime))}
            className="tb-slider"
          />
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ──
export default function EarthquakesPage() {
  const [period, setPeriod] = useState(DEFAULT_PERIOD)
  const [magRange, setMagRange] = useState(MAG_RANGE_DEFAULT)
  const [basemap, setBasemap] = useState('dark-nolabels')
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [viewState, setViewState] = useState({
    latitude: 20,
    longitude: 0,
    zoom: 1.8,
    maxZoom: 8,
    minZoom: 1,
    pitch: 35,
    bearing: 0,
  })
  const [is3D, setIs3D] = useState(true)
  // Memoize MapView so the controller doesn't get recreated every render
  const mapView = useMemo(() => new MapView({ repeat: true, controller: true }), [])
  // Reset pitch when switching modes
  useEffect(() => {
    setViewState((vs) => ({ ...vs, pitch: is3D ? 35 : 0, bearing: is3D ? 0 : 0 }))
  }, [is3D])
  const [hoveredFeature, setHoveredFeature] = useState(null)
  const [tooltipPos, setTooltipPos] = useState([0, 0])
  const [selectedFeature, setSelectedFeature] = useState(null)
  const [showTopQuakes, setShowTopQuakes] = useState(false)
  const [showAbout, setShowAbout] = useState(false)

  const selectFeature = useCallback((f) => {
    setSelectedFeature(f)
    const coords = f?.geometry?.coordinates
    if (coords) {
      setViewState((vs) => ({
        ...vs,
        longitude: coords[0],
        latitude: coords[1],
        zoom: 5,
      }))
    }
  }, [])

  const [playTime, setPlayTime] = useState(() => Date.now())
  const [isPlaying, setIsPlaying] = useState(false)
  const [showAll, setShowAll] = useState(true)
  const intervalRef = useRef(null)

  const endTime = useMemo(() => Date.now(), [])
  const startTime = useMemo(() => endTime - PERIOD_DURATIONS[period.id], [endTime, period.id])

  // Reset playhead when period changes
  useEffect(() => {
    setPlayTime(endTime)
    setShowAll(true)
    setIsPlaying(false)
  }, [period.id])

  // Advance playhead while playing
  useEffect(() => {
    if (!isPlaying) {
      clearInterval(intervalRef.current)
      return
    }
    intervalRef.current = setInterval(() => {
      setPlayTime((prev) => {
        const next = prev + TICK_SPEEDS[period.id]
        return next >= endTime ? (clearInterval(intervalRef.current), endTime) : next
      })
    }, 1000)
    return () => clearInterval(intervalRef.current)
  }, [isPlaying, period.id, endTime])

  // Update isPlaying when playTime reaches end
  useEffect(() => {
    if (playTime >= endTime && isPlaying) {
      setIsPlaying(false)
    }
  }, [playTime, endTime, isPlaying])

  const handlePlay = useCallback(() => {
    setShowAll(false)
    if (playTime >= endTime) setPlayTime(startTime)
    setIsPlaying(true)
  }, [playTime, endTime, startTime])

  const handlePause = useCallback(() => setIsPlaying(false), [])

  const handleScrub = useCallback((t) => {
    setPlayTime(Math.max(startTime, Math.min(t, endTime)))
    setShowAll(false)
    setIsPlaying(false)
  }, [startTime, endTime])

  const handleReset = useCallback(() => {
    setPlayTime(endTime)
    setShowAll(true)
    setIsPlaying(false)
  }, [endTime])

  // Current feed URL derived from period + magnitude range
  const currentFeed = useMemo(() => ({
    url: feedUrl(magRange[0], period),
    label: `${period.label}`,
  }), [magRange, period])

  // Client-side magnitude filter
  const filteredData = useMemo(() => {
    const [min, max] = magRange
    return data.filter((f) => {
      const mag = f.properties?.magnitude ?? f.properties?.mag
      return mag != null && mag >= min && mag <= max
    })
  }, [data, magRange])

  // Client-side time filter
  const visibleData = useMemo(() => {
    if (showAll) return filteredData
    if (isPlaying) {
      const windowMs = TICK_SPEEDS[period.id]
      return filteredData.filter((f) => {
        const t = f.properties?.time ?? 0
        return t >= playTime && t < playTime + windowMs
      })
    }
    return filteredData.filter((f) => (f.properties?.time ?? 0) <= playTime)
  }, [filteredData, playTime, isPlaying, showAll, period.id])

  // Fetch earthquake data
  useEffect(() => {
    setLoading(true)
    setError(null)
    setData([])

    fetch(currentFeed.url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((d) => {
        const features = d.features || []
        setData(features)
        if (features.length > 0) {
          const lons = features.map((f) => f.geometry.coordinates[0])
          const lats = features.map((f) => f.geometry.coordinates[1])
          const minLon = Math.min(...lons)
          const maxLon = Math.max(...lons)
          const minLat = Math.min(...lats)
          const maxLat = Math.max(...lats)
          setViewState({
            ...viewState,
            longitude: (minLon + maxLon) / 2,
            latitude: (minLat + maxLat) / 2,
            width: 800,
            height: 600,
            padding: { top: 60, bottom: 60, left: 60, right: 60 },
          })
        }
      })
      .catch((e) => setError(e.message || 'Failed to load feed'))
      .finally(() => setLoading(false))
  }, [currentFeed.url])

  // Basemap layer
  const basemapLayer = useMemo(
    () =>
      new TileLayer({
        id: 'basemap',
        data: BASEMAPS.find((b) => b.id === basemap).url,
        minZoom: 0,
        maxZoom: 19,
        tileSize: 256,
        getTileData: async ({ url }) => {
          const res = await fetch(url)
          if (!res.ok) return null
          const blob = await res.blob()
          return createImageBitmap(blob)
        },
        renderSubLayers: (props) => {
          if (!props.data) return null
          const { boundingBox } = props.tile
          return new BitmapLayer({
            id: props.id,
            image: props.data,
            bounds: [
              boundingBox[0][0], boundingBox[0][1],
              boundingBox[1][0], boundingBox[1][1],
            ],
          })
        },
      }),
    [basemap]
  )

  // Earthquake layer: 3D columns or 2D points
  const selId = selectedFeature?.id
  const earthquakeLayer = useMemo(
    () => {
      const shared = {
        id: 'earthquakes',
        data: visibleData,
        pickable: true,
        onHover: (info) => {
          setHoveredFeature(info.object)
          if (info.object) {
            setTooltipPos([info.x, info.y])
          }
        },
        onClick: (info) => {
          if (info.object) {
            selectFeature(info.object)
          }
        },
      }
      if (is3D) {
        return new ScaledRadiusColumnLayer({
          ...shared,
          diskResolution: 6,
          getRadius: (d) => {
            const mag = d.properties?.magnitude ?? d.properties?.mag
            if (!mag || isNaN(mag)) return 2
            const base = 1 + mag * 0.5
            return d.id === selId ? base + 4 : base
          },
          radiusUnits: 'pixels',
          angle: 0,
          getPosition: (d) => d.geometry.coordinates.slice(0, 2),
          getFillColor: (d) => {
            if (d.id === selId) return [255, 255, 255, 255]
            return getMagColor(d.properties?.magnitude ?? d.properties?.mag)
          },
          getLineColor: [0, 0, 0, 80],
          getElevation: (d) => {
            const mag = d.properties?.magnitude ?? d.properties?.mag
            if (!mag || isNaN(mag)) return 80000
            const base = Math.max(mag * 36000, 40000)
            return mag >= 6 ? base * 2 : base
          },
          elevationScale: 1,
          extruded: true,
          lineWidthMinPixels: 1,
          lineWidthUnits: 'pixels',
          getLineWidth: 1,
          opacity: 0.85,
          stroked: true,
          filled: true,
        })
      }
      const geojson = { type: 'FeatureCollection', features: visibleData }
      return new GeoJsonLayer({
        ...shared,
        data: geojson,
        getFillColor: (d) => {
          if (d.id === selId) return [255, 255, 255, 255]
          const c = getMagColor(d.properties?.magnitude ?? d.properties?.mag)
          return [...c, 220]
        },
        getLineColor: [255, 255, 255, 200],
        getPointRadius: (d) => {
          const mag = d.properties?.magnitude ?? d.properties?.mag
          if (!mag || isNaN(mag)) return 2
          const base = 1 + mag * 0.5
          return d.id === selId ? base + 4 : base
        },
        pointRadiusUnits: 'pixels',
        pointRadiusMinPixels: 1,
        pointRadiusMaxPixels: 50,
        pointType: 'circle',
        stroked: false,
        filled: true,
        opacity: 0.85,
        parameters: { depthTest: false },
      })
    },
    [visibleData, is3D, selId]
  )

  return (
    <div className="eq-page">
      {/* Top bar */}
      <div className="eq-topbar">
        <div className="eq-topbar-primary">
          <div className="eq-title-block">
            <h2>🌍 Global Earthquake Monitor</h2>
            <p>{data.length.toLocaleString()} events · {currentFeed.label}</p>
          </div>
          <div className="eq-controls">
            <PeriodSelector periods={PERIODS} selected={period} onSelect={setPeriod} />
            <MagnitudeFilter range={magRange} onChange={setMagRange} />
          </div>
        </div>
      </div>

      <div className="eq-bottom-left">
        <BasemapSelector basemaps={BASEMAPS} selected={basemap} onSelect={setBasemap} />
        <button className="mode-toggle" onClick={() => setIs3D((v) => !v)}>
          {is3D ? '2D' : '3D'}
        </button>
        <button className="mode-toggle" onClick={() => setShowTopQuakes((v) => !v)}>
          {showTopQuakes ? '✕ List' : '☰ List'}
        </button>
      </div>

      <div className="eq-bottom-right">
        <button className="eq-about-link" onClick={() => setShowAbout(true)}>About</button>
      </div>

      {/* Loading / Error overlays */}
      {loading && data.length === 0 && (
        <div className="eq-overlay-msg">
          <h3>⏳ Loading earthquake data...</h3>
          <p>Fetching from USGS Feed: {currentFeed.label}</p>
        </div>
      )}
      {error && (
        <div className="eq-overlay-msg">
          <h3>⚠️ Error</h3>
          <p>{error}</p>
          <button className="eq-retry-btn" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      )}

      {/* Deck.gl map */}
      <DeckGL
        layers={[basemapLayer, earthquakeLayer]}
        viewState={viewState}
        onViewStateChange={({ viewState: vs }) => setViewState(vs)}
        views={mapView}
        tooltip={null}
      >
        {hoveredFeature && (
          <EarthquakeTooltip feature={hoveredFeature} x={tooltipPos[0]} y={tooltipPos[1]} />
        )}
      </DeckGL>

      {selectedFeature && (
        <EqSidebar feature={selectedFeature} onClose={() => setSelectedFeature(null)} />
      )}

      {showTopQuakes && (
        <TopQuakes
          data={visibleData}
          onClose={() => setShowTopQuakes(false)}
          onSelect={(f) => {
            selectFeature(f)
            setShowTopQuakes(false)
          }}
        />
      )}

      {/* Timeline */}
      {data.length > 0 && (
        <TimeSlider
          startTime={startTime}
          endTime={endTime}
          playTime={playTime}
          isPlaying={isPlaying}
          showAll={showAll}
          onPlay={handlePlay}
          onPause={handlePause}
          onScrub={handleScrub}
          onReset={handleReset}
        />
      )}

      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
    </div>
  )
}

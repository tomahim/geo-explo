import { Link } from 'react-router-dom'
import './PlaceholderPage.css'

/**
 * Empty page for each analysis route.
 * Will be replaced by the actual map implementation later.
 */
function PlaceholderPage({ title = 'Analysis', description, path = '/' }) {
  return (
    <div className="placeholder-page">
      <Link to="/" className="back-link">← Back to Gallery</Link>

      <div className="placeholder-body">
        <h2>{title}</h2>
        {description && <p className="placeholder-desc">{description}</p>}

        <div className="placeholder-map-box">
          <span className="placeholder-icon">🗺️</span>
          <p>Map and analysis logic will be implemented here.</p>
          <p className="placeholder-note">Self-contained folder available at <code>src/analyses/{path.replace('/', '')}</code></p>
        </div>
      </div>
    </div>
  )
}

export default PlaceholderPage

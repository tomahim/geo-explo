import { useNavigate } from 'react-router-dom'
import './AnalysisCard.css'

/**
 * Reusable card for each geospatial analysis in the gallery.
 * Accepts all props directly from ANALYSIS_CONFIG (spread via destructuring).
 */
function AnalysisCard({ id, title, description, tags, path, screenshot, colors = { gradient: ['#aaa', '#999'], accent: '#555' } }) {
  const navigate = useNavigate()

  return (
    <div className="analysis-card" onClick={() => navigate(path)}>
      {/* Accent bar */}
      <div className="card-accent" style={{ background: `linear-gradient(135deg, ${colors.gradient[0]}, ${colors.gradient[1]})` }} />

      {/* Screenshot image area */}
      <div className="card-screenshot" style={{ borderImageSource: `linear-gradient(135deg, ${colors.gradient[0]}, ${colors.gradient[1]})` }}>
        <img src={screenshot} alt={title} loading="lazy" />
        <span className="card-overlay">Open →</span>
      </div>

      {/* Card body */}
      <div className="card-body">
        <h3>{title}</h3>
        <p>{description}</p>
        {tags && tags.length > 0 && (
          <div className="card-tags">
            {tags.map((tag) => (
              <span key={tag} className="card-tag" style={{ color: colors.accent }}>
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default AnalysisCard

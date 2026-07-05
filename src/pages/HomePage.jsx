import AnalysisCard from '../components/AnalysisCard'
import { ANALYSIS_CONFIG } from '../config/analyses'
import './HomePage.css'

function HomePage() {
  return (
    <div className="home-page">
      {/* Header */}
      <header className="home-header">
        <h1>🌍 Geo Lab</h1>
        <p className="home-subtitle">Explore geospatial analysis tools — pick an experiment to begin.</p>
      </header>

      {/* Gallery grid */}
      <section className="gallery-grid">
        {ANALYSIS_CONFIG.map((analysis) => (
          <AnalysisCard key={analysis.id} {...analysis} />
        ))}
      </section>

      {/* Footer */}
      <footer className="home-footer" />
    </div>
  )
}

export default HomePage

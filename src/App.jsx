import { Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import EarthquakesPage from './analyses/earthquakes/EarthquakesPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/earthquakes" element={<EarthquakesPage />} />
    </Routes>
  )
}

export default App

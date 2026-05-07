import { ArchLensPage } from './pages/ArchLensPage'
import { ArchLensProvider } from './context/ArchLensContext'

function App() {
  return (
    <ArchLensProvider>
      <ArchLensPage />
    </ArchLensProvider>
  )
}

export default App

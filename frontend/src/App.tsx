import { TooltipProvider } from '@/components/ui/tooltip'
import HubPage from './pages/HubPage'

function App() {
  return (
    <TooltipProvider delayDuration={250}>
      <HubPage />
    </TooltipProvider>
  )
}

export default App

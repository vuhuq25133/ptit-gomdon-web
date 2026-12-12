import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useAuth } from '@/providers/AuthProvider'
import HubPage from './pages/HubPage'
import LoginPage from './pages/LoginPage'

function AppGate() {
  const { user } = useAuth()
  return user ? <HubPage /> : <LoginPage />
}

function App() {
  return (
    <TooltipProvider delayDuration={250}>
      <AuthProvider>
        <AppGate />
      </AuthProvider>
    </TooltipProvider>
  )
}

export default App

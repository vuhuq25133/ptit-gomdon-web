import { useState } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useAuth } from '@/providers/AuthProvider'
import HubLayout from '@/layout/HubLayout'
import type { HubTab } from '@/layout/HubHeader'
import LoginPage from '@/pages/LoginPage'
import InboxPage from '@/pages/InboxPage'
import OrdersPage from '@/pages/OrdersPage'

function AppGate() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<HubTab>('chat')

  if (!user) return <LoginPage />

  return (
    <HubLayout activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'chat' ? <InboxPage /> : <OrdersPage />}
    </HubLayout>
  )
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

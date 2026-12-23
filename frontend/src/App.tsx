import { useEffect, useState } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useAuth } from '@/providers/AuthProvider'
import HubLayout from '@/layout/HubLayout'
import { getAllowedTabsForRole, type HubTab } from '@/layout/HubHeader'
import LoginPage from '@/pages/LoginPage'
import InboxPage from '@/pages/InboxPage'
import OrdersPage from '@/pages/OrdersPage'
import WarehousePage from '@/pages/WarehousePage'
import PromotionsPage from '@/pages/PromotionsPage'
import AnalyticsPage from '@/pages/AnalyticsPage'

function AppGate() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<HubTab>('chat')

  useEffect(() => {
    if (!user) return
    const allowed = getAllowedTabsForRole(user.role)
    setActiveTab((prev) => (allowed.includes(prev) ? prev : allowed[0]))
  }, [user?.role, user?.username])

  if (!user) return <LoginPage />

  const allowed = getAllowedTabsForRole(user.role)
  const effectiveTab: HubTab = allowed.includes(activeTab) ? activeTab : allowed[0]

  return (
    <HubLayout activeTab={effectiveTab} onTabChange={setActiveTab}>
      {effectiveTab === 'chat' && <InboxPage />}
      {effectiveTab === 'orders' && <OrdersPage />}
      {effectiveTab === 'warehouse' && <WarehousePage />}
      {effectiveTab === 'promotions' && <PromotionsPage />}
      {effectiveTab === 'analytics' && <AnalyticsPage />}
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

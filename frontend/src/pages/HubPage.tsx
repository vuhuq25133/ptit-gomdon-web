import { useState, useCallback } from 'react'
import HubLayout from '../layout/HubLayout'
import ConversationList, { type ConversationItem } from '../components/conversation-list/ConversationList'
import MessageThread from '../components/message-thread/MessageThread'
import OrderPanel from '../components/order-panel/OrderPanel'
import OrdersDashboard from '../components/orders-dashboard/OrdersDashboard'

// Trang chính: Hộp thư 3 cột và bảng Đơn hàng gom
export default function HubPage() {
  const [activeTab, setActiveTab] = useState<'chat' | 'orders'>('chat')
  const [activeConvId, setActiveConvId] = useState<number | null>(null)
  const [activeCustomerId, setActiveCustomerId] = useState<number | null>(null)
  const [activeConv, setActiveConv] = useState<ConversationItem | null>(null)
  const [convRefreshTick, setConvRefreshTick] = useState<number>(0)

  const handleSelectConversation = useCallback((convId: number, customerId: number | null, convData?: ConversationItem) => {
    setActiveConvId(convId)
    setActiveCustomerId(customerId)
    if (convData) {
      setActiveConv(convData)
    }
  }, [])

  const handleOrderStatusChange = useCallback((newStatus: 'draft' | 'processing' | 'pushed_to_vietship' | 'cancelled' | null) => {
    setActiveConv((prev) => (prev ? { ...prev, order_status: newStatus } : null))
    setConvRefreshTick((t) => t + 1)
  }, [])

  const handleCustomerSync = useCallback((newCustomerId: number | null, newPhone?: string) => {
    if (newCustomerId !== null) setActiveCustomerId(newCustomerId)
    setActiveConv((prev) =>
      prev
        ? {
            ...prev,
            customer_id: newCustomerId ?? prev.customer_id,
            customer_phone: newPhone || prev.customer_phone
          }
        : null
    )
    setConvRefreshTick((t) => t + 1)
  }, [])

  return (
    <HubLayout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      hasDraftOrder={activeConv?.order_status === 'draft'}
      leftPane={
        <ConversationList
          activeConvId={activeConvId}
          refreshTick={convRefreshTick}
          onSelect={handleSelectConversation}
        />
      }
      centerPane={
        <MessageThread
          conversationId={activeConvId}
          activeConversation={activeConv}
        />
      }
      rightPane={
        <OrderPanel
          customerId={activeCustomerId}
          activeConversation={activeConv}
          onOrderStatusChange={handleOrderStatusChange}
          onCustomerSync={handleCustomerSync}
        />
      }
      ordersView={<OrdersDashboard />}
    />
  )
}

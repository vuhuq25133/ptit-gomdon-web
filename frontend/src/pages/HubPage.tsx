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

  const handleSelectConversation = useCallback((convId: number, customerId: number | null, convData?: ConversationItem) => {
    setActiveConvId(convId)
    setActiveCustomerId(customerId)
    if (convData) {
      setActiveConv(convData)
    }
  }, [])

  const handleOrderStatusChange = useCallback((newStatus: 'draft' | 'processing' | 'pushed_to_vietship' | 'cancelled' | null) => {
    setActiveConv((prev) => (prev ? { ...prev, order_status: newStatus } : null))
  }, [])

  return (
    <HubLayout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      hasDraftOrder={activeConv?.order_status === 'draft'}
      leftPane={
        <ConversationList
          activeConvId={activeConvId}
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
        />
      }
      ordersView={<OrdersDashboard />}
    />
  )
}

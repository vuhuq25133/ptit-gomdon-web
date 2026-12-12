import { useCallback, useEffect, useState } from 'react'
import { useHubDrawer } from '@/layout/HubLayout'
import ConversationList, { type ConversationItem } from '@/components/conversation-list/ConversationList'
import MessageThread from '@/components/message-thread/MessageThread'
import OrderPanel from '@/components/order-panel/OrderPanel'

// Page 2: Hộp thư Chat đa kênh 3 cột (Hội thoại | Tin nhắn | Phiếu đơn hàng)
export default function InboxPage() {
  const { isCompact, leftOpen, rightOpen, closeDrawers, setHasDraftOrder } = useHubDrawer()
  const [activeConvId, setActiveConvId] = useState<number | null>(null)
  const [activeCustomerId, setActiveCustomerId] = useState<number | null>(null)
  const [activeConv, setActiveConv] = useState<ConversationItem | null>(null)
  const [convRefreshTick, setConvRefreshTick] = useState<number>(0)

  useEffect(() => {
    setHasDraftOrder(activeConv?.order_status === 'draft')
    return () => setHasDraftOrder(false)
  }, [activeConv?.order_status, setHasDraftOrder])

  const handleSelectConversation = useCallback(
    (convId: number, customerId: number | null, convData?: ConversationItem) => {
      setActiveConvId(convId)
      setActiveCustomerId(customerId)
      if (convData) setActiveConv(convData)
    },
    []
  )

  const handleOrderStatusChange = useCallback((newStatus: ConversationItem['order_status']) => {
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
    <div className="relative flex h-full w-full overflow-hidden">
      {isCompact && (leftOpen || rightOpen) && (
        <div onClick={closeDrawers} className="absolute inset-0 z-20 bg-black/70 transition-opacity" />
      )}

      {/* CỘT 1 – Danh sách hội thoại */}
      <aside
        className={
          isCompact
            ? `absolute inset-y-0 left-0 z-30 w-[284px] max-w-[85vw] bg-card border-r border-white/[0.08] transform transition-transform duration-200 ease-out ${
                leftOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
              }`
            : `shrink-0 bg-card overflow-hidden transition-[width] duration-200 ease-out ${
                leftOpen ? 'w-[284px] border-r border-white/[0.08]' : 'w-0 border-r-0'
              }`
        }
      >
        <div className="w-[284px] h-full overflow-y-auto">
          <ConversationList
            activeConvId={activeConvId}
            refreshTick={convRefreshTick}
            onSelect={handleSelectConversation}
          />
        </div>
      </aside>

      {/* CỘT 2 – Khung chat trung tâm */}
      <main className="flex-1 flex flex-col min-w-0 bg-background">
        <MessageThread conversationId={activeConvId} activeConversation={activeConv} />
      </main>

      {/* CỘT 3 – Phiếu đơn hàng */}
      <aside
        className={
          isCompact
            ? `absolute inset-y-0 right-0 z-30 w-[352px] max-w-[92vw] bg-card border-l border-white/[0.08] transform transition-transform duration-200 ease-out ${
                rightOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
              }`
            : `shrink-0 bg-card overflow-hidden transition-[width] duration-200 ease-out ${
                rightOpen ? 'w-[352px] border-l border-white/[0.08]' : 'w-0 border-l-0'
              }`
        }
      >
        <div className="w-[352px] h-full overflow-y-auto">
          <OrderPanel
            customerId={activeCustomerId}
            activeConversation={activeConv}
            onOrderStatusChange={handleOrderStatusChange}
            onCustomerSync={handleCustomerSync}
          />
        </div>
      </aside>
    </div>
  )
}

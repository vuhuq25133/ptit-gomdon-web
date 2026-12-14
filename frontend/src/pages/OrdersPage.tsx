import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import GoldKpiCards from '@/components/orders-dashboard/GoldKpiCards'
import BatchControlBar from '@/components/orders-dashboard/BatchControlBar'
import OrdersFilterBar from '@/components/orders-dashboard/OrdersFilterBar'
import OrdersTable from '@/components/orders-dashboard/OrdersTable'
import OrderDetailDialog from '@/components/orders-dashboard/OrderDetailDialog'
import { useOrdersDashboard } from '@/components/orders-dashboard/useOrdersDashboard'

// Page 3: Bảng điều khiển Đơn hàng gom, KPI tầng Gold & Đợt vận chuyển Cut-off
export default function OrdersPage() {
  const d = useOrdersDashboard()

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      <GoldKpiCards
        gold={d.gold}
        ordersFallbackCount={d.totalOrders || d.orders.length}
        channelFilter={d.channelFilter}
        onToggleChannel={d.setChannelFilter}
      />

      <BatchControlBar
        batchSummary={d.batchSummary}
        fallbackPendingCount={d.gold?.totals.processing_orders ?? 0}
        countdownSec={d.countdownSec}
        dispatchingBatch={d.dispatchingBatch}
        canDispatch={d.isAdmin}
        onDispatchBatch={d.handleDispatchBatch}
      />

      {d.toast && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            d.toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
          }`}
        >
          <span>{d.toast.text}</span>
          <Button type="button" variant="ghost" size="icon-xs" onClick={() => d.setToast(null)} aria-label="Đóng thông báo">
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      )}

      <OrdersFilterBar
        channelFilter={d.channelFilter}
        statusFilter={d.statusFilter}
        searchBy={d.searchBy}
        searchQuery={d.searchQuery}
        loading={d.loading}
        onChannelChange={d.setChannelFilter}
        onStatusChange={d.setStatusFilter}
        onSearchByChange={d.setSearchBy}
        onSearchQueryChange={d.setSearchQuery}
        onClearSearch={d.clearSearch}
        onRefresh={() => d.fetchData(false)}
      />

      <OrdersTable
        orders={d.orders}
        total={d.totalOrders}
        page={d.page}
        limit={d.limit}
        totalPages={d.totalPages}
        sortBy={d.sortBy}
        sortDir={d.sortDir}
        loading={d.loading}
        copiedCode={d.copiedCode}
        pushingOrderId={d.pushingOrderId}
        canExpressPush={d.isAdmin}
        onSortChange={d.handleSortChange}
        onPageChange={d.setPage}
        onLimitChange={d.setLimit}
        onSelectOrder={(ord) => void d.handleOpenOrderDetail(ord)}
        onCopyTracking={d.handleCopy}
        onExpressPush={d.handleExpressPush}
      />

      <OrderDetailDialog
        order={d.selectedOrder}
        copiedCode={d.copiedCode}
        pushingOrderId={d.pushingOrderId}
        canExpressPush={d.isAdmin}
        onClose={() => d.setSelectedOrder(null)}
        onCopy={d.handleCopy}
        onExpressPush={d.handleExpressPush}
      />
    </div>
  )
}

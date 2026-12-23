import { Clock, Package, Truck, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import BatchControlBar from '@/components/orders-dashboard/BatchControlBar'
import OrdersFilterBar from '@/components/orders-dashboard/OrdersFilterBar'
import OrdersTable from '@/components/orders-dashboard/OrdersTable'
import OrderDetailDialog from '@/components/orders-dashboard/OrderDetailDialog'
import { ALL_CHANNELS, CHANNEL_META } from '@/components/orders-dashboard/orderDashboardShared'
import { useOrdersDashboard } from '@/components/orders-dashboard/useOrdersDashboard'

// Tab 2: Vận hành đơn hàng gom đa kênh & Điều phối đợt vận chuyển Cut-off
export default function OrdersPage() {
  const d = useOrdersDashboard()

  const channelCounts = ALL_CHANNELS.reduce<Record<string, number>>((acc, ch) => {
    const found = d.gold?.by_channel.find((c) => c.source_channel === ch)
    acc[ch] = found ? Number(found.total_orders || 0) : 0
    return acc
  }, {})

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      {/* Thanh tổng quan tác nghiệp gọn 1 dòng + lọc nhanh 5 kênh */}
      <div className="bg-card border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
            <span className="text-zinc-400">Tổng đơn:</span>
            <strong className="font-mono text-sm text-white tabular-nums">
              {d.gold?.totals.total_orders ?? (d.totalOrders || d.orders.length)}
            </strong>
          </div>
          <span className="text-zinc-700">|</span>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} />
            <span className="text-zinc-400">Nháp:</span>
            <strong className="font-mono text-amber-300 tabular-nums">{d.gold?.totals.draft_orders ?? 0}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />
            <span className="text-zinc-400">Chờ gom đợt:</span>
            <strong className="font-mono text-[#38C6DF] tabular-nums">{d.gold?.totals.processing_orders ?? 0}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
            <span className="text-zinc-400">Đã đẩy VietShip:</span>
            <strong className="font-mono text-emerald-400 tabular-nums">{d.gold?.totals.pushed_orders ?? 0}</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ALL_CHANNELS.map((ch) => {
            const meta = CHANNEL_META[ch]
            const active = d.channelFilter === ch
            return (
              <button
                key={ch}
                type="button"
                onClick={() => d.setChannelFilter(active ? 'all' : ch)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#0E8FA6]/20 border-[#0E8FA6]/60 text-white'
                    : 'bg-[#17191D] border-white/[0.08] text-zinc-300 hover:border-white/[0.18] hover:text-white'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${meta.dotCls}`} />
                <span>{meta.label}</span>
                <span className="font-mono text-[10px] text-zinc-400">{channelCounts[ch] || 0}</span>
              </button>
            )
          })}
        </div>
      </div>

      <BatchControlBar
        batchSummary={d.batchSummary}
        fallbackPendingCount={d.gold?.totals.processing_orders ?? 0}
        countdownSec={d.countdownSec}
        dispatchingBatch={d.dispatchingBatch}
        canDispatch={d.canManageWarehouse}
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
        canExpressPush={d.canManageWarehouse}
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
        canExpressPush={d.canManageWarehouse}
        onClose={() => d.setSelectedOrder(null)}
        onCopy={d.handleCopy}
        onExpressPush={d.handleExpressPush}
      />
    </div>
  )
}

import { AlertTriangle, Box, ClipboardList, Truck } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { FulfillmentFilterStatus, InventorySummary, StockFilterMode, WarehouseSection } from './warehouseTypes'

type WarehouseKpiCardsProps = {
  invSummary: InventorySummary | null
  fulCounts: { pending_pick: number; picking: number; packed_ready: number; handed_over: number; total: number }
  activeSection: WarehouseSection
  activeStockFilter: StockFilterMode
  activeFulStatus: FulfillmentFilterStatus
  onFilterInventory: (mode: StockFilterMode) => void
  onFilterFulfillments: (status: FulfillmentFilterStatus) => void
}

export default function WarehouseKpiCards({
  invSummary,
  fulCounts,
  activeSection,
  activeStockFilter,
  activeFulStatus,
  onFilterInventory,
  onFilterFulfillments
}: WarehouseKpiCardsProps) {
  const lowCount = invSummary?.low_stock_count ?? 0
  const outCount = invSummary?.out_of_stock_count ?? 0
  const openCount = fulCounts.pending_pick + fulCounts.picking

  return (
    <div className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <Card
        role="button"
        tabIndex={0}
        onClick={() => onFilterInventory('all')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onFilterInventory('all') }}
        className={`cursor-pointer transition-colors hover:border-[#38C6DF]/40 ${
          activeSection === 'inventory' && activeStockFilter === 'all' ? 'border-[#38C6DF]/50' : ''
        }`}
        title="Nhấn để xem toàn bộ 290 SKU tồn kho"
      >
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <Box className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />TỒN KHO KHẢ DỤNG
          </CardTitle>
          <span className="font-mono text-[10px] text-[#38C6DF] tabular-nums">{invSummary?.total_skus ?? 0} SKU</span>
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-white tabular-nums">
              {(invSummary?.total_available ?? 0).toLocaleString('vi-VN')}
            </span>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
              Đã bán/giữ: {invSummary?.total_sold ?? 0}
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500">
            Tổng nhập: {(invSummary?.total_base_stock ?? 0).toLocaleString('vi-VN')} sản phẩm
          </p>
        </CardContent>
      </Card>

      <Card
        role="button"
        tabIndex={0}
        onClick={() => onFilterInventory('low_or_out')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onFilterInventory('low_or_out') }}
        className={`cursor-pointer transition-colors hover:border-amber-400/45 ${
          activeSection === 'inventory' && activeStockFilter !== 'all' ? 'border-amber-400/55' : ''
        }`}
        title="Nhấn để lọc các SKU sắp hết hoặc hết hàng"
      >
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} />CẢNH BÁO TỒN THẤP
          </CardTitle>
          <span className="font-mono text-[10px] text-amber-300">Nhấn để lọc</span>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-amber-300 tabular-nums">
              {lowCount + outCount}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onFilterInventory('low') }}
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                  activeSection === 'inventory' && activeStockFilter === 'low'
                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                    : 'bg-amber-500/10 border-amber-500/25 text-amber-300 hover:bg-amber-500/20'
                }`}
                title="Chỉ lọc các SKU sắp hết hàng"
              >
                Sắp hết: {lowCount}
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onFilterInventory('out') }}
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
                  activeSection === 'inventory' && activeStockFilter === 'out'
                    ? 'bg-red-500/25 border-red-400/60 text-red-200'
                    : 'bg-red-500/10 border-red-500/25 text-red-300 hover:bg-red-500/20'
                }`}
                title="Chỉ lọc các SKU đã hết hàng cần nhập"
              >
                Hết: {outCount}
              </button>
            </div>
          </div>
          <p className="font-mono text-[10px] text-zinc-500">Chọn riêng Sắp hết hoặc Hết hàng để ưu tiên nhập kho</p>
        </CardContent>
      </Card>

      <Card
        role="button"
        tabIndex={0}
        onClick={() => onFilterFulfillments('open')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onFilterFulfillments('open') }}
        className={`cursor-pointer transition-colors hover:border-[#38C6DF]/45 ${
          activeSection === 'fulfillments' && (activeFulStatus === 'open' || activeFulStatus === 'pending_pick' || activeFulStatus === 'picking')
            ? 'border-[#38C6DF]/55'
            : ''
        }`}
        title="Nhấn để chuyển sang danh sách phiếu chờ soạn & đang đóng gói"
      >
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />PHIẾU CHỜ SOẠN / ĐÓNG
          </CardTitle>
          <span className="font-mono text-[10px] text-zinc-400">5 kênh bán</span>
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-[#38C6DF] tabular-nums">{openCount}</span>
            <span className="font-mono text-[11px] text-amber-300 tabular-nums">
              Đang soạn: {fulCounts.picking}
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500">
            Chờ soạn: {fulCounts.pending_pick} · Đã đóng gói: {fulCounts.packed_ready}
          </p>
        </CardContent>
      </Card>

      <Card
        role="button"
        tabIndex={0}
        onClick={() => onFilterFulfillments('handed_over')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onFilterFulfillments('handed_over') }}
        className={`cursor-pointer transition-colors hover:border-emerald-400/45 ${
          activeSection === 'fulfillments' && activeFulStatus === 'handed_over' ? 'border-emerald-400/55' : ''
        }`}
        title="Nhấn để lọc các phiếu đã bàn giao vận chuyển VietShip"
      >
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />ĐÃ BÀN GIAO VẬN CHUYỂN
          </CardTitle>
          <span className="font-mono text-[10px] text-emerald-400 tabular-nums">{fulCounts.total} phiếu</span>
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
              {fulCounts.handed_over}
            </span>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
              Sẵn bàn giao: {fulCounts.packed_ready}
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500">Đồng bộ trực tiếp với đợt gom VietShip</p>
        </CardContent>
      </Card>
    </div>
  )
}

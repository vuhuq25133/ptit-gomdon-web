import { Layers, Package, TrendingUp, Truck } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { GoldSummary } from './orderDashboardShared'

type GoldKpiCardsProps = {
  gold: GoldSummary | null
}

// 4 thẻ KPI tầng Gold thời gian thực (hiển thị trên Tab Thống kê)
export default function GoldKpiCards({ gold }: GoldKpiCardsProps) {
  const totalDiscount = Number(gold?.totals.total_discount ?? 0)
  const savedParcels = Number(gold?.totals.consolidated_parcels_saved ?? 0)
  const promoOrders = Number(gold?.totals.promo_orders_count ?? 0)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />TỔNG ĐƠN &amp; DOANH THU
          </CardTitle>
          <span className="font-mono text-[10px] text-[#38C6DF] tabular-nums">{gold?.unique_customers ?? 0} khách</span>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-white tabular-nums">
              {gold?.totals.total_orders ?? 0}
            </span>
            <span className="font-mono text-sm font-semibold text-zinc-200 tabular-nums">
              {Number(gold?.totals.gross_revenue ?? 0).toLocaleString('vi-VN')} đ
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500 tabular-nums">
            Nháp: {gold?.totals.draft_orders ?? 0} · Chờ gom: {gold?.totals.processing_orders ?? 0} · Hủy: {gold?.totals.cancelled_orders ?? 0}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />ĐỒNG BỘ VIETSHIP
          </CardTitle>
          <span className="font-mono text-[10px] text-emerald-400 tabular-nums">
            {gold?.vietship_sync.success_rate_pct ?? 0}% OK
          </span>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
              {gold?.totals.pushed_orders ?? 0}
            </span>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
              {gold?.vietship_sync.success_count ?? 0}/{gold?.vietship_sync.total_attempts ?? 0} lượt đẩy
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500 truncate">Tỷ lệ đồng bộ vận đơn thành công</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />CHUYỂN ĐỔI CHAT
          </CardTitle>
          <span className="font-mono text-[10px] text-zinc-400">FB · Zalo</span>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-[#38C6DF] tabular-nums">
              {gold?.overall_conversion_pct ?? 0}%
            </span>
            <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
              {gold?.chat_stats.converted_conversations ?? 0}/{gold?.chat_stats.total_conversations ?? 0} hội thoại
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500 truncate">Tỷ lệ hội thoại chuyển hóa thành đơn</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />TIẾT KIỆM GOM KIỆN &amp; KM
          </CardTitle>
          <span className="font-mono text-[10px] text-amber-300 tabular-nums">{promoOrders} đơn KM</span>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-white tabular-nums">
              {savedParcels} <span className="text-xs font-normal text-zinc-400">kiện</span>
            </span>
            <span className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
              -{totalDiscount.toLocaleString('vi-VN')} đ
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500 truncate">Số kiện giảm nhờ gộp vận đơn &amp; tổng ưu đãi</p>
        </CardContent>
      </Card>
    </div>
  )
}

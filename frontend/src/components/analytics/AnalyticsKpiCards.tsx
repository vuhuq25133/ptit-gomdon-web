import { ArrowDownRight, ArrowUpRight, Package, TrendingUp, Truck, Users } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { GoldSummary } from '@/components/orders-dashboard/orderDashboardShared'

export type AnalyticsSummaryData = {
  total_orders: number
  valid_orders: number
  cancelled_orders: number
  net_revenue: number
  total_discount: number
  avg_order_value: number
  consolidated_parcels_saved: number
  unique_customers: number
}

export type AnalyticsDeltaPct = {
  net_revenue_pct: number | null
  valid_orders_pct: number | null
  avg_order_value_pct: number | null
  unique_customers_pct: number | null
}

type AnalyticsKpiCardsProps = {
  summary?: AnalyticsSummaryData
  deltaPct?: AnalyticsDeltaPct
  gold: GoldSummary | null
  fromDisplay: string
  toDisplay: string
}

function DeltaPill({ pct }: { pct: number | null | undefined }) {
  if (pct === null || pct === undefined) {
    return (
      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] text-zinc-400">
        Kỳ mới
      </span>
    )
  }
  const positive = pct >= 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded border tabular-nums ${
        positive
          ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
          : 'bg-rose-500/12 border-rose-500/30 text-rose-300'
      }`}
      title="So với kỳ liền trước có cùng số ngày"
    >
      {positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {positive ? `+${pct}%` : `${pct}%`}
    </span>
  )
}

export default function AnalyticsKpiCards({
  summary,
  deltaPct,
  gold,
  fromDisplay,
  toDisplay
}: AnalyticsKpiCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-[#38C6DF]/12 border border-[#38C6DF]/25 inline-flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />
            </span>
            <span>DOANH THU THUẦN</span>
          </CardTitle>
          <DeltaPill pct={deltaPct?.net_revenue_pct} />
        </CardHeader>
        <CardContent className="space-y-1">
          <p className="font-display text-2xl font-bold text-white tabular-nums">
            {Number(summary?.net_revenue ?? 0).toLocaleString('vi-VN')} đ
          </p>
          <p className="font-mono text-[10.5px] text-zinc-400 tabular-nums">
            Ưu đãi KM: <span className="text-amber-300">-{Number(summary?.total_discount ?? 0).toLocaleString('vi-VN')} đ</span>
          </p>
          <p className="font-mono text-[10px] text-zinc-500">
            Kỳ {fromDisplay} - {toDisplay}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-emerald-500/12 border border-emerald-500/25 inline-flex items-center justify-center">
              <Package className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />
            </span>
            <span>ĐƠN HÀNG &amp; AOV</span>
          </CardTitle>
          <DeltaPill pct={deltaPct?.valid_orders_pct} />
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
              {summary?.valid_orders ?? 0}
              <span className="text-xs font-normal text-zinc-400 ml-1">đơn</span>
            </span>
            <span className="font-mono text-xs font-semibold text-[#38C6DF] tabular-nums">
              AOV {Number(summary?.avg_order_value ?? 0).toLocaleString('vi-VN')} đ
            </span>
          </div>
          <p className="font-mono text-[10.5px] text-zinc-400 tabular-nums">
            Phát sinh: {summary?.total_orders ?? 0} · Hủy/Hoàn: {summary?.cancelled_orders ?? 0}
          </p>
          <p className="font-mono text-[10px] text-zinc-500">Giá trị trung bình mỗi đơn hợp lệ</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-violet-500/12 border border-violet-500/25 inline-flex items-center justify-center">
              <Users className="w-3.5 h-3.5 text-violet-400" strokeWidth={1.75} />
            </span>
            <span>KHÁCH &amp; CHAT</span>
          </CardTitle>
          <DeltaPill pct={deltaPct?.unique_customers_pct} />
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-white tabular-nums">
              {summary?.unique_customers ?? gold?.unique_customers ?? 0}
              <span className="text-xs font-normal text-zinc-400 ml-1">khách</span>
            </span>
            <span className="font-mono text-xs font-semibold text-violet-300 tabular-nums">
              Chat {gold?.overall_conversion_pct ?? 0}%
            </span>
          </div>
          <p className="font-mono text-[10.5px] text-zinc-400 tabular-nums">
            Chuyển đổi FB/Zalo: {gold?.chat_stats.converted_conversations ?? 0}/{gold?.chat_stats.total_conversations ?? 0} hội thoại
          </p>
          <p className="font-mono text-[10px] text-zinc-500">
            Toàn hệ thống: {gold?.unique_customers ?? 0} khách (v_chat_conversion_rate)
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-amber-500/12 border border-amber-500/25 inline-flex items-center justify-center">
              <Truck className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} />
            </span>
            <span>GOM KIỆN &amp; VIETSHIP</span>
          </CardTitle>
          <span className="font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 tabular-nums">
            {gold?.vietship_sync.success_rate_pct ?? 0}% OK
          </span>
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-amber-300 tabular-nums">
              {summary?.consolidated_parcels_saved ?? 0}
              <span className="text-xs font-normal text-zinc-400 ml-1">kiện gộp</span>
            </span>
            <span className="font-mono text-xs text-emerald-400 tabular-nums">
              {gold?.totals.pushed_orders ?? 0} đã đẩy
            </span>
          </div>
          <p className="font-mono text-[10.5px] text-zinc-400 tabular-nums">
            Đồng bộ VietShip: {gold?.vietship_sync.success_count ?? 0}/{gold?.vietship_sync.total_attempts ?? 0} lượt
          </p>
          <p className="font-mono text-[10px] text-zinc-500">
            Tiết kiệm kiện nhờ gom đợt (v_sync_audit_summary)
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

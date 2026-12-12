import { Layers, Package, TrendingUp, Truck } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ALL_CHANNELS, CHANNEL_META, type GoldSummary } from './orderDashboardShared'

type GoldKpiCardsProps = {
  gold: GoldSummary | null
  ordersFallbackCount: number
  channelFilter: string
  onToggleChannel: (channel: string) => void
}

export default function GoldKpiCards({
  gold,
  ordersFallbackCount,
  channelFilter,
  onToggleChannel
}: GoldKpiCardsProps) {
  const channelCounts = ALL_CHANNELS.reduce<Record<string, number>>((acc, ch) => {
    const found = gold?.by_channel.find((c) => c.source_channel === ch)
    acc[ch] = found ? Number(found.total_orders || 0) : 0
    return acc
  }, {})

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />TỔNG ĐƠN GOM
          </CardTitle>
          <span className="font-mono text-[10px] text-[#38C6DF] tabular-nums">{gold?.unique_customers ?? 0} khách</span>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-white tabular-nums">
              {gold?.totals.total_orders ?? ordersFallbackCount}
            </span>
            <span className="font-mono text-sm font-semibold text-zinc-200 tabular-nums">
              {Number(gold?.totals.gross_revenue ?? 0).toLocaleString('vi-VN')} đ
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500 tabular-nums">
            Nháp: {gold?.totals.draft_orders ?? 0} · Chờ gom đợt: {gold?.totals.processing_orders ?? 0} · Hủy: {gold?.totals.cancelled_orders ?? 0}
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
              {gold?.vietship_sync.success_count ?? 0}/{gold?.vietship_sync.total_attempts ?? 0} sync
            </span>
          </div>
          <p className="font-mono text-[10px] text-zinc-500 truncate">Lịch sử đồng bộ vận đơn</p>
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
          <p className="font-mono text-[10px] text-zinc-500 truncate">Tỷ lệ hội thoại thành đơn</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />PHÂN BỔ 5 KÊNH
          </CardTitle>
          <span className="font-mono text-[10px] text-zinc-500">5 nguồn bán</span>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1.5">
            {ALL_CHANNELS.map((ch) => {
              const meta = CHANNEL_META[ch]
              const active = channelFilter === ch
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => onToggleChannel(active ? 'all' : ch)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10.5px] font-medium border transition-colors cursor-pointer tabular-nums ${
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
        </CardContent>
      </Card>
    </div>
  )
}

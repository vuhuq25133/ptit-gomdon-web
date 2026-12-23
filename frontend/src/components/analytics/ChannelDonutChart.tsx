import { useMemo, useState } from 'react'
import { PieChart } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CHANNEL_META } from '@/components/orders-dashboard/orderDashboardShared'

export type PeriodicChannelRow = {
  source_channel: string
  total_orders: number
  valid_orders: number
  cancelled_orders: number
  net_revenue: number
  total_discount: number
}

export const CHANNEL_COLORS: Record<string, string> = {
  landing_page: '#38C6DF',
  facebook: '#3B82F6',
  zalo: '#0EA5E9',
  shopee: '#F97316',
  tiktok: '#F43F5E'
}

type ChannelDonutChartProps = {
  channels: PeriodicChannelRow[]
  selectedChannel: string
  onSelectChannel: (channel: string) => void
}

function formatShortVnd(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)} tỷ`
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)} tr`
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`
  return `${Math.round(val)} đ`
}

export default function ChannelDonutChart({
  channels,
  selectedChannel,
  onSelectChannel
}: ChannelDonutChartProps) {
  const [hoveredChannel, setHoveredChannel] = useState<string | null>(null)

  const totalRev = useMemo(
    () => channels.reduce((acc, c) => acc + Math.max(0, Number(c.net_revenue || 0)), 0),
    [channels]
  )

  const radius = 58
  const circumference = 2 * Math.PI * radius

  const segments = useMemo(() => {
    let accOffset = 0
    return channels
      .filter((c) => Number(c.net_revenue || 0) > 0)
      .map((c) => {
        const rev = Number(c.net_revenue || 0)
        const share = totalRev > 0 ? rev / totalRev : 0
        const dashLen = share * circumference
        const offset = accOffset
        accOffset += dashLen
        return {
          ...c,
          rev,
          sharePct: totalRev > 0 ? Number(((rev * 100) / totalRev).toFixed(1)) : 0,
          dashLen,
          dashOffset: -offset,
          color: CHANNEL_COLORS[c.source_channel] || '#71717a',
          label: CHANNEL_META[c.source_channel]?.label || c.source_channel
        }
      })
  }, [channels, totalRev, circumference])

  const focusKey = hoveredChannel || (selectedChannel !== 'all' ? selectedChannel : null)
  const focusSeg = focusKey ? segments.find((s) => s.source_channel === focusKey) || null : null

  const toggleChannel = (ch: string) => {
    onSelectChannel(selectedChannel === ch ? 'all' : ch)
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2 flex-row items-center justify-between space-y-0 gap-2">
        <CardTitle className="inline-flex items-center gap-1.5">
          <PieChart className="w-4 h-4 text-[#38C6DF]" strokeWidth={1.75} />CƠ CẤU 5 KÊNH BÁN
        </CardTitle>
        {selectedChannel !== 'all' ? (
          <button
            type="button"
            onClick={() => onSelectChannel('all')}
            className="font-mono text-[10px] text-[#38C6DF] hover:underline cursor-pointer"
          >
            Bỏ lọc kênh
          </button>
        ) : (
          <span className="font-mono text-[10px] text-zinc-500">Nhấn kênh để lọc</span>
        )}
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-3">
        {segments.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-lg">
            Chưa có doanh thu theo kênh.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-center pt-1">
              <div className="relative w-[156px] h-[156px]">
                <svg viewBox="0 0 156 156" className="w-full h-full -rotate-90" role="img" aria-label="Biểu đồ tỷ trọng 5 kênh bán">
                  <circle
                    cx={78}
                    cy={78}
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth={18}
                  />
                  {segments.map((seg) => {
                    const isActive =
                      selectedChannel === seg.source_channel || hoveredChannel === seg.source_channel
                    const isDimmed =
                      (selectedChannel !== 'all' && selectedChannel !== seg.source_channel) ||
                      (hoveredChannel !== null && hoveredChannel !== seg.source_channel)
                    return (
                      <circle
                        key={seg.source_channel}
                        cx={78}
                        cy={78}
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isActive ? 21 : 17}
                        strokeDasharray={`${Math.max(0, seg.dashLen - 1.5)} ${circumference}`}
                        strokeDashoffset={seg.dashOffset}
                        strokeOpacity={isDimmed ? 0.35 : 0.95}
                        className="transition-all duration-150 cursor-pointer"
                        onMouseEnter={() => setHoveredChannel(seg.source_channel)}
                        onMouseLeave={() => setHoveredChannel(null)}
                        onClick={() => toggleChannel(seg.source_channel)}
                      />
                    )
                  })}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-3">
                  {focusSeg ? (
                    <>
                      <span className="font-mono text-base font-bold text-white tabular-nums">
                        {focusSeg.sharePct}%
                      </span>
                      <span className="text-[10.5px] text-zinc-300 truncate max-w-[92px]">{focusSeg.label}</span>
                      <span className="font-mono text-[10px] text-[#38C6DF] tabular-nums">
                        {formatShortVnd(focusSeg.rev)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-mono text-sm font-bold text-white tabular-nums">
                        {formatShortVnd(totalRev)}
                      </span>
                      <span className="text-[10px] text-zinc-500">Tổng 5 kênh</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              {segments.map((seg) => {
                const isSelected = selectedChannel === seg.source_channel
                return (
                  <button
                    key={seg.source_channel}
                    type="button"
                    onClick={() => toggleChannel(seg.source_channel)}
                    onMouseEnter={() => setHoveredChannel(seg.source_channel)}
                    onMouseLeave={() => setHoveredChannel(null)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0E8FA6]/18 border border-[#38C6DF]/45'
                        : 'hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                      <span className="text-zinc-200 truncate">{seg.label}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0">
                      <span className="text-zinc-400">{seg.sharePct}%</span>
                      <span className="text-zinc-100 font-medium">{formatShortVnd(seg.rev)}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

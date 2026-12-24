import { useMemo, useState } from 'react'
import { BarChart3, LineChart } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export type PeriodGranularity = 'week' | 'month' | 'quarter'

export type PeriodicBucket = {
  bucket: string
  period_start?: string
  period_end?: string
  period_label?: string
  total_orders: number
  valid_orders: number
  cancelled_orders: number
  net_revenue: number
  total_discount: number
}

type RevenueTrendChartProps = {
  loading: boolean
  hasData: boolean
  period: PeriodGranularity
  periodLabel: string
  channelLabel: string
  fromDisplay: string
  toDisplay: string
  series: PeriodicBucket[]
}

function getWeekEndIso(startIso: string): string {
  const [y, m, d] = startIso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + 6))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

function formatDateShort(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function formatBucketAxis(item: PeriodicBucket, period: PeriodGranularity, multiYear: boolean): string {
  const { bucket } = item
  if (period === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(bucket)) {
    const startIso = item.period_start || bucket
    const endIso = item.period_end || getWeekEndIso(startIso)
    const [, m1, d1] = startIso.split('-')
    const [, m2, d2] = endIso.split('-')
    if (m1 === m2) return `${Number(d1)}-${Number(d2)}/${Number(m1)}`
    return `${Number(d1)}/${Number(m1)}-${Number(d2)}/${Number(m2)}`
  }
  if (period === 'month' && /^\d{4}-\d{2}$/.test(bucket)) {
    const [yyyy, mm] = bucket.split('-')
    return multiYear ? `${Number(mm)}/${yyyy.slice(2)}` : `${Number(mm)}`
  }
  if (period === 'quarter' && /^(\d{4})-Q([1-4])$/.test(bucket)) {
    const match = bucket.match(/^(\d{4})-Q([1-4])$/)
    if (match) {
      const [, yyyy, q] = match
      return multiYear ? `Quý ${q}/${yyyy.slice(2)}` : `Quý ${q}`
    }
  }
  return bucket
}

function formatBucketTooltip(item: PeriodicBucket, period: PeriodGranularity): string {
  const { bucket } = item
  if (period === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(bucket)) {
    const startIso = item.period_start || bucket
    const endIso = item.period_end || getWeekEndIso(startIso)
    return `Tuần ${formatDateShort(startIso)} - ${formatDateShort(endIso)}`
  }
  if (period === 'month' && /^\d{4}-\d{2}$/.test(bucket)) {
    const [yyyy, mm] = bucket.split('-')
    const rangeSuffix =
      item.period_start && item.period_end
        ? ` (${item.period_start.slice(8, 10)}/${mm} - ${item.period_end.slice(8, 10)}/${mm})`
        : ''
    return `Tháng ${Number(mm)}/${yyyy}${rangeSuffix}`
  }
  if (period === 'quarter' && /^(\d{4})-Q([1-4])$/.test(bucket)) {
    const match = bucket.match(/^(\d{4})-Q([1-4])$/)
    if (match) {
      const [, yyyy, q] = match
      const rangeSuffix =
        item.period_start && item.period_end
          ? ` (${item.period_start.slice(8, 10)}/${item.period_start.slice(5, 7)} - ${item.period_end.slice(8, 10)}/${item.period_end.slice(5, 7)})`
          : ''
      return `Quý ${q}/${yyyy}${rangeSuffix}`
    }
  }
  return item.period_label || bucket
}

function formatCompactVnd(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}tỷ`
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}tr`
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`
  return String(Math.round(val))
}

export default function RevenueTrendChart({
  loading,
  hasData,
  period,
  periodLabel,
  channelLabel,
  fromDisplay,
  toDisplay,
  series
}: RevenueTrendChartProps) {
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const maxRevenue = useMemo(
    () => Math.max(100_000, ...series.map((s) => Number(s.net_revenue || 0))),
    [series]
  )

  const hasAnyOrders = useMemo(
    () => series.some((s) => Number(s.total_orders || 0) > 0 || Number(s.net_revenue || 0) > 0),
    [series]
  )

  const yearsInSeries = useMemo(() => {
    const ys = new Set<string>()
    for (const s of series) {
      const m = String(s.bucket || '').match(/^(\d{4})/)
      if (m) ys.add(m[1])
    }
    return Array.from(ys)
  }, [series])
  const multiYear = yearsInSeries.length > 1
  const singleYearLabel = yearsInSeries.length === 1 ? yearsInSeries[0] : ''

  const hoveredBucket = hoveredIdx !== null && hoveredIdx < series.length ? series[hoveredIdx] : null
  const perSlotMinW = period === 'week' ? 86 : 78
  const svgW = Math.max(700, series.length * perSlotMinW + 96)
  const plotLeft = 64
  const plotRight = svgW - 24
  const plotW = plotRight - plotLeft
  const plotBottom = 200
  const plotHeight = 160

  const points = useMemo(() => {
    if (series.length === 0) return []
    const slotW = plotW / series.length
    return series.map((item, idx) => {
      const cx = plotLeft + idx * slotW + slotW / 2
      const rev = Number(item.net_revenue || 0)
      const barH = rev > 0 ? Math.max(4, (rev / maxRevenue) * plotHeight) : 0
      const cy = plotBottom - barH
      return { item, idx, cx, cy, barH, slotW, rev }
    })
  }, [series, plotW, maxRevenue])

  const linePath = useMemo(() => {
    if (points.length === 0) return ''
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)}`).join(' ')
  }, [points])

  const areaPath = useMemo(() => {
    if (points.length === 0) return ''
    const first = points[0]
    const last = points[points.length - 1]
    return `${linePath} L ${last.cx.toFixed(1)} ${plotBottom} L ${first.cx.toFixed(1)} ${plotBottom} Z`
  }, [points, linePath])

  const axisFooterHint = useMemo(() => {
    if (period === 'month') return singleYearLabel ? `Tháng (Năm ${singleYearLabel})` : 'Tháng / Năm'
    if (period === 'quarter') return singleYearLabel ? `Quý (Năm ${singleYearLabel})` : 'Quý / Năm'
    return 'Tuần (Thứ 2 - Chủ nhật)'
  }, [period, singleYearLabel])

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2 flex-row items-center justify-between space-y-0 flex-wrap gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-4 h-4 text-[#38C6DF] shrink-0" strokeWidth={1.75} />
          <CardTitle className="truncate">
            DOANH THU THUẦN {periodLabel.toUpperCase()} · {channelLabel.toUpperCase()}
          </CardTitle>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {hoveredBucket ? (
            <div className="inline-flex items-center gap-2.5 px-2.5 py-1 rounded-md bg-[#17191D] border border-[#0E8FA6]/40 text-[11px] font-mono tabular-nums">
              <span className="text-[#38C6DF] font-semibold">{formatBucketTooltip(hoveredBucket, period)}</span>
              <span className="text-white">{hoveredBucket.net_revenue.toLocaleString('vi-VN')} đ</span>
              <span className="text-emerald-400">{hoveredBucket.valid_orders} đơn</span>
              {hoveredBucket.total_discount > 0 && (
                <span className="text-amber-300">KM -{hoveredBucket.total_discount.toLocaleString('vi-VN')} đ</span>
              )}
            </div>
          ) : (
            <span className="font-mono text-[10.5px] text-zinc-500">
              {axisFooterHint} · {series.length} mốc
            </span>
          )}

          <div className="inline-flex items-center rounded-lg bg-[#0D0E11] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setChartType('bar')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                chartType === 'bar' ? 'bg-[#0E8FA6] text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
              title="Biểu đồ cột"
            >
              <BarChart3 className="w-3 h-3" strokeWidth={1.75} />
              <span>Cột</span>
            </button>
            <button
              type="button"
              onClick={() => setChartType('line')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                chartType === 'line' ? 'bg-[#0E8FA6] text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
              title="Biểu đồ đường"
            >
              <LineChart className="w-3 h-3" strokeWidth={1.75} />
              <span>Đường</span>
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center">
        {loading && !hasData ? (
          <Skeleton className="h-64 w-full rounded-lg" />
        ) : series.length === 0 || !hasAnyOrders ? (
          <div className="h-60 flex items-center justify-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-lg">
            Chưa có dữ liệu đơn hàng ({channelLabel}) từ {fromDisplay} đến {toDisplay}.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} 252`}
              className="w-full h-64 select-none"
              role="img"
              aria-label="Biểu đồ doanh thu định kỳ"
            >
              <defs>
                <linearGradient id="gomdonBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38C6DF" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#0E8FA6" stopOpacity="0.38" />
                </linearGradient>
                <linearGradient id="gomdonBarHoverGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#67E8F9" stopOpacity="1" />
                  <stop offset="100%" stopColor="#0E8FA6" stopOpacity="0.7" />
                </linearGradient>
                <linearGradient id="gomdonAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38C6DF" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#0E8FA6" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = plotBottom - ratio * plotHeight
                return (
                  <g key={ratio}>
                    <line
                      x1={plotLeft}
                      y1={y}
                      x2={plotRight}
                      y2={y}
                      stroke={ratio === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.07)'}
                      strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={plotLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#71717a"
                      fontSize="10"
                      fontFamily="ui-monospace, monospace"
                    >
                      {formatCompactVnd(maxRevenue * ratio)}
                    </text>
                  </g>
                )
              })}

              {chartType === 'line' && points.length > 0 && (
                <>
                  {points.length > 1 && <path d={areaPath} fill="url(#gomdonAreaGrad)" />}
                  {points.length > 1 && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#38C6DF"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </>
              )}

              {points.map(({ item, idx, cx, cy, barH, slotW, rev }) => {
                const isHover = hoveredIdx === idx
                const barW = Math.min(44, Math.max(18, slotW * 0.52))
                const shortLabel = formatBucketAxis(item, period, multiYear)
                const hasVal = rev > 0 || item.valid_orders > 0
                return (
                  <g
                    key={item.bucket}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    {/* Vùng đón chuột rộng theo cột */}
                    <rect
                      x={cx - slotW / 2}
                      y={20}
                      width={slotW}
                      height={plotBottom - 20 + 28}
                      fill="transparent"
                    />

                    {/* Vạch chia nhỏ trên trục hoành */}
                    <line
                      x1={cx}
                      y1={plotBottom}
                      x2={cx}
                      y2={plotBottom + 4}
                      stroke={isHover ? '#38C6DF' : 'rgba(255,255,255,0.18)'}
                    />

                    {chartType === 'bar' ? (
                      barH > 0 ? (
                        <rect
                          x={cx - barW / 2}
                          y={cy}
                          width={barW}
                          height={barH}
                          rx={5}
                          fill={isHover ? 'url(#gomdonBarHoverGrad)' : 'url(#gomdonBarGrad)'}
                        />
                      ) : (
                        <rect
                          x={cx - barW / 2}
                          y={plotBottom - 2}
                          width={barW}
                          height={2}
                          rx={1}
                          fill={isHover ? 'rgba(56,198,223,0.45)' : 'rgba(255,255,255,0.08)'}
                        />
                      )
                    ) : (
                      <>
                        {isHover && (
                          <line
                            x1={cx}
                            y1={cy}
                            x2={cx}
                            y2={plotBottom}
                            stroke="rgba(56,198,223,0.45)"
                            strokeDasharray="3 3"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isHover ? 6 : hasVal ? 4.2 : 3}
                          fill={isHover ? '#67E8F9' : hasVal ? '#38C6DF' : '#3f3f46'}
                          stroke="#111215"
                          strokeWidth={2}
                        />
                      </>
                    )}

                    {item.valid_orders > 0 && (
                      <text
                        x={cx}
                        y={cy - 8}
                        textAnchor="middle"
                        fill={isHover ? '#ffffff' : '#a1a1aa'}
                        fontSize="9.5"
                        fontFamily="ui-monospace, monospace"
                      >
                        {item.valid_orders} đơn
                      </text>
                    )}
                    <text
                      x={cx}
                      y={222}
                      textAnchor="middle"
                      fill={isHover ? '#38C6DF' : hasVal ? '#a1a1aa' : '#52525b'}
                      fontSize={period === 'week' ? '9.5' : '10.5'}
                      fontWeight={hasVal || isHover ? 600 : 400}
                      fontFamily="ui-monospace, monospace"
                    >
                      {shortLabel}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

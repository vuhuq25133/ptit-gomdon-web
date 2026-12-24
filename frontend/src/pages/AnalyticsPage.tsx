import { useCallback, useEffect, useMemo, useState } from 'react'
import { Calendar, Download, Filter, Layers, Package, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import AnalyticsKpiCards, {
  type AnalyticsDeltaPct,
  type AnalyticsSummaryData
} from '@/components/analytics/AnalyticsKpiCards'
import ChannelDonutChart, { CHANNEL_COLORS, type PeriodicChannelRow } from '@/components/analytics/ChannelDonutChart'
import RevenueTrendChart, { type PeriodGranularity, type PeriodicBucket } from '@/components/analytics/RevenueTrendChart'
import { CHANNEL_META, type GoldSummary } from '@/components/orders-dashboard/orderDashboardShared'
import { useAuth } from '@/providers/AuthProvider'

type TopSkuRow = {
  sku: string
  product_name: string
  category: string
  qty_sold: number
  revenue: number
}

type PeriodicResponse = {
  success: boolean
  period: PeriodGranularity
  channel: string
  from: string
  to: string
  weekly_range_clamped?: boolean
  summary: AnalyticsSummaryData
  previous_period?: {
    from: string
    to: string
    valid_orders: number
    net_revenue: number
    avg_order_value: number
    unique_customers: number
  }
  delta_pct?: AnalyticsDeltaPct
  series: PeriodicBucket[]
  by_channel: PeriodicChannelRow[]
  top_skus: TopSkuRow[]
}

const PERIOD_LABELS: Array<{ value: PeriodGranularity; label: string }> = [
  { value: 'week', label: 'Theo Tuần' },
  { value: 'month', label: 'Theo Tháng' },
  { value: 'quarter', label: 'Theo Quý' }
]

const PERIOD_SHORT_TITLES: Record<PeriodGranularity, string> = {
  week: 'Theo Tuần',
  month: 'Theo Tháng',
  quarter: 'Theo Quý'
}

const PRESETS_BY_PERIOD: Record<PeriodGranularity, Array<{ label: string; count: number }>> = {
  week: [
    { label: '4 tuần', count: 4 },
    { label: '8 tuần', count: 8 },
    { label: '12 tuần', count: 12 }
  ],
  month: [
    { label: '3 tháng', count: 3 },
    { label: '6 tháng', count: 6 },
    { label: '12 tháng', count: 12 }
  ],
  quarter: [
    { label: '2 quý', count: 2 },
    { label: '4 quý (1 năm)', count: 4 }
  ]
}

const DEFAULT_COUNT_BY_PERIOD: Record<PeriodGranularity, number> = {
  week: 12,
  month: 6,
  quarter: 4
}

const CHANNEL_OPTIONS = [
  { value: 'all', label: 'Tất cả 5 kênh' },
  { value: 'landing_page', label: 'Web Storefront' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'zalo', label: 'Zalo' },
  { value: 'shopee', label: 'Shopee' },
  { value: 'tiktok', label: 'TikTok Shop' }
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toIsoUtc(dt: Date): string {
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

function getTodayVnIso(): string {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000)
  return vnNow.toISOString().slice(0, 10)
}

function buildAlignedPresetRange(period: PeriodGranularity, count: number): { from: string; to: string } {
  const today = getTodayVnIso()
  const [y, m, d] = today.split('-').map(Number)

  if (period === 'week') {
    const dt = new Date(Date.UTC(y, m - 1, d))
    const dow = dt.getUTCDay()
    const diffToMon = dow === 0 ? -6 : 1 - dow
    const curMon = new Date(Date.UTC(y, m - 1, d + diffToMon))
    const curSun = new Date(Date.UTC(curMon.getUTCFullYear(), curMon.getUTCMonth(), curMon.getUTCDate() + 6))
    const startMon = new Date(
      Date.UTC(curMon.getUTCFullYear(), curMon.getUTCMonth(), curMon.getUTCDate() - (count - 1) * 7)
    )
    return { from: toIsoUtc(startMon), to: toIsoUtc(curSun) }
  }

  if (period === 'month') {
    const endMonth = new Date(Date.UTC(y, m, 0)) // Ngày 28/29/30/31 cuối tháng hiện tại
    const total = y * 12 + (m - 1) - (count - 1)
    const sy = Math.floor(total / 12)
    const sm = ((total % 12) + 12) % 12 + 1
    return { from: `${sy}-${pad2(sm)}-01`, to: toIsoUtc(endMonth) }
  }

  // quarter: đầu quý bắt đầu -> ngày cuối quý hiện tại (31/03, 30/06, 30/09, 31/12)
  const curQ = Math.floor((m - 1) / 3) + 1
  const curStartM = (curQ - 1) * 3 + 1
  const endQuarter = new Date(Date.UTC(y, curStartM + 2, 0))
  const totalStart = y * 12 + (curStartM - 1) - (count - 1) * 3
  const sy = Math.floor(totalStart / 12)
  const sm = ((totalStart % 12) + 12) % 12 + 1
  return { from: `${sy}-${pad2(sm)}-01`, to: toIsoUtc(endQuarter) }
}

function formatDateVn(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [yyyy, mm, dd] = iso.split('-')
    return `${dd}/${mm}/${yyyy}`
  }
  return iso
}

export default function AnalyticsPage() {
  const { refreshSession } = useAuth()
  const [gold, setGold] = useState<GoldSummary | null>(null)
  const [period, setPeriod] = useState<PeriodGranularity>('week')
  const [channel, setChannel] = useState<string>('all')
  const initialRange = useMemo(() => buildAlignedPresetRange('week', DEFAULT_COUNT_BY_PERIOD.week), [])
  const [fromDate, setFromDate] = useState<string>(initialRange.from)
  const [toDate, setToDate] = useState<string>(initialRange.to)
  const [periodic, setPeriodic] = useState<PeriodicResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchAnalytics = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ period, from: fromDate, to: toDate })
      if (channel !== 'all') qs.set('channel', channel)
      const [goldRes, perRes] = await Promise.all([
        fetch('/api/orders/gold-summary'),
        fetch(`/api/orders/analytics/periodic?${qs.toString()}`)
      ])
      if (goldRes.status === 401 || perRes.status === 401) {
        void refreshSession()
        return
      }
      const [goldJson, perJson] = await Promise.all([
        goldRes.json().catch(() => null),
        perRes.json().catch(() => null)
      ])
      if (goldJson?.success && goldJson.data) setGold(goldJson.data)
      if (perJson?.success) setPeriodic(perJson as PeriodicResponse)
    } catch {
      // Giữ dữ liệu cũ nếu lỗi mạng tạm thời
    } finally {
      setLoading(false)
    }
  }, [period, channel, fromDate, toDate, refreshSession])

  useEffect(() => {
    void fetchAnalytics()
  }, [fetchAnalytics])

  const handlePeriodChange = (next: PeriodGranularity) => {
    const range = buildAlignedPresetRange(next, DEFAULT_COUNT_BY_PERIOD[next])
    setPeriod(next)
    setFromDate(range.from)
    setToDate(range.to)
  }

  const applyDateRangePreset = (count: number) => {
    const range = buildAlignedPresetRange(period, count)
    setFromDate(range.from)
    setToDate(range.to)
  }

  const handleExportCsv = () => {
    const qs = new URLSearchParams({ period, from: fromDate, to: toDate })
    if (channel !== 'all') qs.set('channel', channel)
    window.open(`/api/orders/analytics/export.csv?${qs.toString()}`, '_blank', 'noopener,noreferrer')
  }

  const totalChannelRev = useMemo(
    () => (periodic?.by_channel || []).reduce((acc, c) => acc + Number(c.net_revenue || 0), 0),
    [periodic]
  )

  const periodLabel = PERIOD_SHORT_TITLES[period] || 'Theo Tuần'
  const channelLabel = CHANNEL_OPTIONS.find((c) => c.value === channel)?.label || 'Tất cả 5 kênh'
  const effectiveFrom = periodic?.from || fromDate
  const effectiveTo = periodic?.to || toDate
  const fromDisplay = formatDateVn(effectiveFrom)
  const toDisplay = formatDateVn(effectiveTo)

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      {/* Thanh điều khiển lọc kỳ thống kê & kênh bán hàng */}
      <div className="bg-card border border-white/[0.08] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[200px]">
            <Select value={period} onValueChange={(v) => handlePeriodChange(v as PeriodGranularity)}>
              <SelectTrigger className="h-8 bg-[#090A0C] text-xs font-medium">
                <SelectValue placeholder="Kỳ thống kê" />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_LABELS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-[162px]">
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger className="h-8 bg-[#090A0C] text-xs font-medium">
                <div className="flex items-center gap-1.5 truncate">
                  <Filter className="w-3 h-3 text-[#38C6DF] shrink-0" strokeWidth={1.75} />
                  <SelectValue placeholder="Kênh bán" />
                </div>
              </SelectTrigger>
              <SelectContent>
                {CHANNEL_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="inline-flex items-center gap-1">
            {PRESETS_BY_PERIOD[period].map((preset) => (
              <Button
                key={preset.label}
                type="button"
                size="xs"
                variant="secondary"
                onClick={() => applyDateRangePreset(preset.count)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Calendar className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-8 w-[132px] bg-[#090A0C] font-mono text-xs"
            />
            <span>đến</span>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-8 w-[132px] bg-[#090A0C] font-mono text-xs"
            />
          </div>

          <Button type="button" variant="secondary" size="sm" onClick={() => void fetchAnalytics()}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38C6DF]' : ''}`} strokeWidth={1.75} />
            <span>Tải lại</span>
          </Button>
          <Button type="button" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Xuất CSV (Excel)</span>
          </Button>
        </div>
      </div>

      {/* 4 Thẻ KPI hợp nhất (loại bỏ trùng lặp 8 thẻ, giữ đủ 3 Gold Views + so sánh kỳ trước) */}
      <AnalyticsKpiCards
        summary={periodic?.summary}
        deltaPct={periodic?.delta_pct}
        gold={gold}
        fromDisplay={fromDisplay}
        toDisplay={toDisplay}
      />

      {/* Hàng biểu đồ chính: Trái 8 cột Doanh thu (Cột/Đường Gradient) + Phải 4 cột Donut 5 kênh */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8">
          <RevenueTrendChart
            loading={loading}
            hasData={Boolean(periodic)}
            period={period}
            periodLabel={periodLabel}
            channelLabel={channelLabel}
            fromDisplay={fromDisplay}
            toDisplay={toDisplay}
            series={periodic?.series || []}
          />
        </div>
        <div className="xl:col-span-4">
          <ChannelDonutChart
            channels={periodic?.by_channel || []}
            selectedChannel={channel}
            onSelectChannel={setChannel}
          />
        </div>
      </div>

      {/* Bảng 2 cột: Chi tiết 5 kênh & Top 10 SKU bán chạy */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="overflow-hidden">
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />CHI TIẾT DOANH THU 5 KÊNH
            </CardTitle>
            <span className="font-mono text-[10px] text-zinc-500">Nhấn vào kênh để lọc chi tiết</span>
          </CardHeader>
          <CardContent className="p-0">
            {(periodic?.by_channel || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">Chưa có đơn hàng trong kỳ chọn.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Kênh bán</TableHead>
                    <TableHead className="text-right">Đơn hợp lệ</TableHead>
                    <TableHead className="text-right">Giảm giá</TableHead>
                    <TableHead className="text-right">Doanh thu thuần</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(periodic?.by_channel || []).map((c) => {
                    const meta = CHANNEL_META[c.source_channel] || { label: c.source_channel, dotCls: 'bg-zinc-400' }
                    const sharePct = totalChannelRev > 0 ? Math.round((c.net_revenue * 100) / totalChannelRev) : 0
                    const barColor = CHANNEL_COLORS[c.source_channel] || '#0E8FA6'
                    const isSelected = channel === c.source_channel
                    return (
                      <TableRow
                        key={c.source_channel}
                        onClick={() => setChannel((prev) => (prev === c.source_channel ? 'all' : c.source_channel))}
                        className={`cursor-pointer ${isSelected ? 'bg-[#0E8FA6]/12' : ''}`}
                        title="Nhấn để lọc biểu đồ & Top SKU theo kênh này"
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: barColor }} />
                            <span className="font-medium text-zinc-100">{meta.label}</span>
                            <span className="font-mono text-[10px] text-zinc-500">{sharePct}%</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${sharePct}%`, backgroundColor: barColor }} />
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-zinc-200 tabular-nums">
                          {c.valid_orders}
                          {c.cancelled_orders > 0 && (
                            <span className="text-zinc-500 text-[10px] ml-1">({c.cancelled_orders} hủy)</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-amber-300 tabular-nums">
                          {c.total_discount > 0 ? `-${c.total_discount.toLocaleString('vi-VN')} đ` : '-'}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-white tabular-nums">
                          {c.net_revenue.toLocaleString('vi-VN')} đ
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />TOP 10 SKU BÁN CHẠY · {channelLabel.toUpperCase()}
            </CardTitle>
            <span className="font-mono text-[10px] text-zinc-500">Không tính đơn nháp / hủy</span>
          </CardHeader>
          <CardContent className="p-0">
            {(periodic?.top_skus || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">Chưa có sản phẩm bán ra trong kỳ chọn.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>#</TableHead>
                    <TableHead>Sản phẩm &amp; SKU</TableHead>
                    <TableHead className="text-right">SL bán</TableHead>
                    <TableHead className="text-right">Doanh thu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(periodic?.top_skus || []).map((s, idx) => (
                    <TableRow key={s.sku}>
                      <TableCell className="font-mono text-xs text-zinc-500 w-8">{idx + 1}</TableCell>
                      <TableCell>
                        <p className="text-xs font-medium text-zinc-100 truncate max-w-[230px]">{s.product_name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[10.5px] text-zinc-400">{s.sku}</span>
                          {s.category && <Badge variant="secondary" className="text-[9.5px] py-0 px-1.5">{s.category}</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                        {s.qty_sold}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-zinc-100 tabular-nums whitespace-nowrap">
                        {s.revenue.toLocaleString('vi-VN')} đ
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

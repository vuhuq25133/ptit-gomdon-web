import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Calendar,
  Download,
  Layers,
  Package,
  RefreshCw,
  Tag,
  TrendingUp
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import GoldKpiCards from '@/components/orders-dashboard/GoldKpiCards'
import { CHANNEL_META, type GoldSummary } from '@/components/orders-dashboard/orderDashboardShared'
import { useAuth } from '@/providers/AuthProvider'

type PeriodGranularity = 'day' | 'week' | 'month' | 'quarter'

type PeriodicBucket = {
  bucket: string
  total_orders: number
  valid_orders: number
  cancelled_orders: number
  net_revenue: number
  total_discount: number
}

type PeriodicChannelRow = {
  source_channel: string
  total_orders: number
  valid_orders: number
  cancelled_orders: number
  net_revenue: number
  total_discount: number
}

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
  from: string
  to: string
  summary: {
    total_orders: number
    valid_orders: number
    cancelled_orders: number
    net_revenue: number
    total_discount: number
    avg_order_value: number
    consolidated_parcels_saved: number
  }
  series: PeriodicBucket[]
  by_channel: PeriodicChannelRow[]
  top_skus: TopSkuRow[]
}

const PERIOD_LABELS: Array<{ value: PeriodGranularity; label: string }> = [
  { value: 'day', label: 'Ngày' },
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
  { value: 'quarter', label: 'Quý' }
]

function isoDateDaysAgo(daysBack: number): string {
  const now = new Date()
  const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  const dt = new Date(vnNow.getTime() - daysBack * 24 * 60 * 60 * 1000)
  return dt.toISOString().slice(0, 10)
}

function formatCompactVnd(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}tỷ`
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}tr`
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`
  return String(Math.round(val))
}

export default function AnalyticsPage() {
  const { refreshSession } = useAuth()
  const [gold, setGold] = useState<GoldSummary | null>(null)
  const [period, setPeriod] = useState<PeriodGranularity>('day')
  const [fromDate, setFromDate] = useState<string>(() => isoDateDaysAgo(30))
  const [toDate, setToDate] = useState<string>(() => isoDateDaysAgo(0))
  const [periodic, setPeriodic] = useState<PeriodicResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const fetchAnalytics = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ period, from: fromDate, to: toDate })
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
  }, [period, fromDate, toDate, refreshSession])

  useEffect(() => {
    void fetchAnalytics()
  }, [fetchAnalytics])

  const applyPreset = (days: number, nextPeriod?: PeriodGranularity) => {
    setFromDate(isoDateDaysAgo(days))
    setToDate(isoDateDaysAgo(0))
    if (nextPeriod) setPeriod(nextPeriod)
  }

  const handleExportCsv = () => {
    const qs = new URLSearchParams({ period, from: fromDate, to: toDate })
    window.open(`/api/orders/analytics/export.csv?${qs.toString()}`, '_blank', 'noopener,noreferrer')
  }

  const series = periodic?.series || []
  const maxRevenue = useMemo(
    () => Math.max(100_000, ...series.map((s) => Number(s.net_revenue || 0))),
    [series]
  )
  const totalChannelRev = useMemo(
    () => (periodic?.by_channel || []).reduce((acc, c) => acc + Number(c.net_revenue || 0), 0),
    [periodic]
  )

  const hoveredBucket = hoveredIdx !== null ? series[hoveredIdx] : null

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      {/* 4 Thẻ KPI tầng Gold thời gian thực (chuyển từ Tab Đơn gom sang) */}
      <GoldKpiCards gold={gold} />

      {/* Thanh điều khiển Thống kê định kỳ theo Ngày / Tuần / Tháng / Quý */}
      <div className="bg-card border border-white/[0.08] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg bg-[#090A0C] border border-white/[0.08] p-0.5">
            {PERIOD_LABELS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setPeriod(item.value)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  period === item.value
                    ? 'bg-[#0E8FA6] text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1">
            <Button type="button" size="xs" variant="secondary" onClick={() => applyPreset(7, 'day')}>7 ngày</Button>
            <Button type="button" size="xs" variant="secondary" onClick={() => applyPreset(30, 'day')}>30 ngày</Button>
            <Button type="button" size="xs" variant="secondary" onClick={() => applyPreset(90, 'week')}>90 ngày</Button>
            <Button type="button" size="xs" variant="secondary" onClick={() => applyPreset(365, 'quarter')}>1 năm</Button>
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
            <span>Xuất CSV</span>
          </Button>
        </div>
      </div>

      {/* 4 Chỉ số tổng hợp trong kỳ đã chọn */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card>
          <CardHeader className="pb-1.5 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />DOANH THU TRONG KỲ
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              {Number(periodic?.summary.net_revenue ?? 0).toLocaleString('vi-VN')} đ
            </p>
            <p className="font-mono text-[10px] text-zinc-500 mt-0.5">
              {fromDate} đến {toDate}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />ĐƠN HỢP LỆ / HỦY
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
              {periodic?.summary.valid_orders ?? 0}
              <span className="text-xs font-normal text-zinc-400 ml-1.5">
                / {periodic?.summary.cancelled_orders ?? 0} hủy
              </span>
            </p>
            <p className="font-mono text-[10px] text-zinc-500 mt-0.5">
              Tổng phát sinh: {periodic?.summary.total_orders ?? 0} đơn
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />GIÁ TRỊ ĐƠN TB (AOV)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-bold text-[#38C6DF] tabular-nums">
              {Number(periodic?.summary.avg_order_value ?? 0).toLocaleString('vi-VN')} đ
            </p>
            <p className="font-mono text-[10px] text-zinc-500 mt-0.5">Trung bình mỗi đơn hợp lệ</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} />GIẢM GIÁ &amp; GOM KIỆN
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-bold text-amber-300 tabular-nums">
              -{Number(periodic?.summary.total_discount ?? 0).toLocaleString('vi-VN')} đ
            </p>
            <p className="font-mono text-[10px] text-zinc-500 mt-0.5">
              Tiết kiệm {periodic?.summary.consolidated_parcels_saved ?? 0} kiện vận chuyển nhờ gộp đơn
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Biểu đồ doanh thu định kỳ SVG trực tiếp */}
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#38C6DF]" strokeWidth={1.75} />
            <CardTitle>BIỂU ĐỒ DOANH THU THUẦN THEO {PERIOD_LABELS.find((p) => p.value === period)?.label.toUpperCase()}</CardTitle>
          </div>
          {hoveredBucket ? (
            <div className="inline-flex items-center gap-3 px-2.5 py-1 rounded-md bg-[#17191D] border border-[#0E8FA6]/40 text-[11px] font-mono tabular-nums">
              <span className="text-[#38C6DF] font-semibold">{hoveredBucket.bucket}</span>
              <span className="text-white">{hoveredBucket.net_revenue.toLocaleString('vi-VN')} đ</span>
              <span className="text-emerald-400">{hoveredBucket.valid_orders} đơn</span>
              {hoveredBucket.total_discount > 0 && (
                <span className="text-amber-300">KM -{hoveredBucket.total_discount.toLocaleString('vi-VN')} đ</span>
              )}
            </div>
          ) : (
            <span className="font-mono text-[10.5px] text-zinc-500">
              Di chuột lên cột để xem chi tiết từng kỳ ({series.length} mốc)
            </span>
          )}
        </CardHeader>
        <CardContent>
          {loading && !periodic ? (
            <Skeleton className="h-56 w-full rounded-lg" />
          ) : series.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-lg">
              Chưa có dữ liệu đơn hàng trong khoảng thời gian từ {fromDate} đến {toDate}.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(680, series.length * 64 + 80)} 240`}
                className="w-full h-56 select-none"
                role="img"
                aria-label="Biểu đồ doanh thu định kỳ"
              >
                {/* 4 đường lưới ngang */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 195 - ratio * 165
                  return (
                    <g key={ratio}>
                      <line
                        x1={56}
                        y1={y}
                        x2={Math.max(660, series.length * 64 + 64)}
                        y2={y}
                        stroke="rgba(255,255,255,0.07)"
                        strokeDasharray={ratio === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={48}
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

                {series.map((item, idx) => {
                  const chartWidth = Math.max(600, series.length * 64)
                  const slotW = chartWidth / series.length
                  const barW = Math.min(36, Math.max(14, slotW * 0.56))
                  const x = 60 + idx * slotW + (slotW - barW) / 2
                  const barH = Math.max(3, (item.net_revenue / maxRevenue) * 165)
                  const y = 195 - barH
                  const isHover = hoveredIdx === idx
                  const shortLabel = item.bucket.length > 7 ? item.bucket.slice(5) : item.bucket

                  return (
                    <g
                      key={item.bucket}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx={4}
                        fill={isHover ? '#38C6DF' : '#0E8FA6'}
                        fillOpacity={isHover ? 1 : 0.85}
                      />
                      <text
                        x={x + barW / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fill={isHover ? '#ffffff' : '#a1a1aa'}
                        fontSize="9.5"
                        fontFamily="ui-monospace, monospace"
                      >
                        {item.valid_orders}đ
                      </text>
                      <text
                        x={x + barW / 2}
                        y={214}
                        textAnchor="middle"
                        fill={isHover ? '#38C6DF' : '#71717a'}
                        fontSize="10"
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

      {/* Bảng 2 cột: Doanh thu 5 kênh & Top 10 SKU bán chạy */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="overflow-hidden">
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />DOANH THU THEO 5 KÊNH BÁN
            </CardTitle>
            <span className="font-mono text-[10px] text-zinc-500">Tầng Gold · v_periodic_revenue</span>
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
                    return (
                      <TableRow key={c.source_channel}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${meta.dotCls}`} />
                            <span className="font-medium text-zinc-100">{meta.label}</span>
                            <span className="font-mono text-[10px] text-zinc-500">{sharePct}%</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                            <div className="h-full bg-[#0E8FA6] rounded-full" style={{ width: `${sharePct}%` }} />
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
              <Package className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />TOP 10 SKU BÁN CHẠY TRONG KỲ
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
                    <TableHead>SKU &amp; Sản phẩm</TableHead>
                    <TableHead className="text-right">SL bán</TableHead>
                    <TableHead className="text-right">Doanh thu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(periodic?.top_skus || []).map((s, idx) => (
                    <TableRow key={s.sku}>
                      <TableCell className="font-mono text-xs text-zinc-500 w-8">{idx + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-[#38C6DF]">{s.sku}</span>
                          {s.category && <Badge variant="secondary" className="text-[9.5px] py-0 px-1.5">{s.category}</Badge>}
                        </div>
                        <p className="text-[11px] text-zinc-300 truncate max-w-[220px] mt-0.5">{s.product_name}</p>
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

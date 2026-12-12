import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Package,
  Truck,
  TrendingUp,
  Layers,
  Search,
  RefreshCw,
  X,
  Copy,
  Check,
  Zap,
  Loader2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { useAuth } from '@/providers/AuthProvider'
import BatchControlBar from './BatchControlBar'
import OrderDetailDialog from './OrderDetailDialog'
import {
  ALL_CHANNELS,
  CHANNEL_META,
  formatAddressDisplay,
  renderStatusBadge,
  type BatchSummary,
  type GoldSummary,
  type UnifiedOrder
} from './orderDashboardShared'

export default function OrdersDashboard() {
  const { isAdmin, refreshSession } = useAuth()
  const [orders, setOrders] = useState<UnifiedOrder[]>([])
  const [gold, setGold] = useState<GoldSummary | null>(null)
  const [batchSummary, setBatchSummary] = useState<BatchSummary | null>(null)
  const [countdownSec, setCountdownSec] = useState(0)
  const [dispatchingBatch, setDispatchingBatch] = useState(false)
  const [loading, setLoading] = useState(true)
  const [channelFilter, setChannelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [pushingOrderId, setPushingOrderId] = useState<number | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<UnifiedOrder | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [toast, setToast] = useState<{ type: 'success' | 'warning'; text: string } | null>(null)

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const qs = new URLSearchParams()
      if (channelFilter !== 'all') qs.set('channel', channelFilter)
      if (statusFilter !== 'all') qs.set('status', statusFilter)
      if (searchQuery.trim()) qs.set('q', searchQuery.trim())

      const [ordersRes, goldRes, batchRes] = await Promise.all([
        fetch(`/api/orders?${qs.toString()}`),
        fetch('/api/orders/gold-summary'),
        fetch('/api/orders/batch/summary').catch(() => null)
      ])
      if (ordersRes.status === 401 || goldRes.status === 401) {
        void refreshSession()
        return
      }
      const [ordersJson, goldJson] = await Promise.all([ordersRes.json(), goldRes.json()])
      if (ordersJson?.success && Array.isArray(ordersJson.data)) setOrders(ordersJson.data)
      if (goldJson?.success && goldJson.data) setGold(goldJson.data)
      if (batchRes && batchRes.ok) {
        const batchJson = await batchRes.json()
        if (batchJson?.success) {
          setBatchSummary(batchJson)
          setCountdownSec(Number(batchJson.schedule?.seconds_until_cutoff || 0))
        }
      }
    } catch {
      // Giữ nguyên dữ liệu hiện tại nếu lỗi mạng tạm thời
    } finally {
      if (!silent) setLoading(false)
    }
  }, [channelFilter, statusFilter, searchQuery, refreshSession])

  const handleOpenOrderDetail = useCallback(async (ord: UnifiedOrder) => {
    setSelectedOrder(ord)
    try {
      const res = await fetch(`/api/orders/${ord.id}`)
      if (res.status === 401) {
        void refreshSession()
        return
      }
      const json = await res.json()
      if (json?.success && json.data) {
        setSelectedOrder((prev) => (prev && prev.id === ord.id ? json.data : prev))
      }
    } catch {
      // Giữ nguyên dữ liệu tóm tắt nếu mạng tạm gián đoạn
    }
  }, [refreshSession])

  useEffect(() => {
    fetchData(false)
    const timer = setInterval(() => fetchData(true), 5000)
    return () => clearInterval(timer)
  }, [fetchData])

  useEffect(() => {
    const tick = setInterval(() => setCountdownSec((p) => (p > 0 ? p - 1 : 0)), 1000)
    return () => clearInterval(tick)
  }, [])

  const trackingCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const o of orders) {
      if (o.tracking_code) counts[o.tracking_code] = (counts[o.tracking_code] || 0) + 1
    }
    return counts
  }, [orders])

  const handleDispatchBatch = async () => {
    if (dispatchingBatch) return
    setDispatchingBatch(true); setToast(null)
    try {
      const json = await (await fetch('/api/orders/batch/dispatch', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trigger: 'manual' })
      })).json()
      if (json.success) {
        if (json.dispatched_orders > 0) {
          const saveNote = json.merged_savings > 0 ? ` (gộp tiết kiệm ${json.merged_savings} kiện)` : ''
          setToast({
            type: 'success',
            text: `Đẩy đợt ${json.batch_id} thành công: ${json.dispatched_orders} đơn → ${json.dispatched_parcels} kiện${saveNote} · Đã xếp hàng đợi nhắn mã vận đơn khách.`
          })
        } else {
          setToast({ type: 'warning', text: json.message || 'Hiện không có đơn chờ gom đợt.' })
        }
        fetchData(true)
      } else {
        setToast({ type: 'warning', text: `Chưa đẩy được đợt vận chuyển: ${json.error || 'VietShip chưa phản hồi.'}` })
      }
    } catch {
      setToast({ type: 'warning', text: 'Không thể kết nối máy chủ khi đẩy đợt vận chuyển.' })
    } finally {
      setDispatchingBatch(false)
    }
  }

  const handleExpressPush = async (orderId: number) => {
    setPushingOrderId(orderId); setToast(null)
    try {
      const json = await (await fetch(`/api/orders/${orderId}/express-push`, { method: 'POST' })).json()
      if (json.success) {
        setToast({
          type: 'success',
          text: `Đẩy Hỏa tốc thành công đơn #${orderId} → VietShip (${json.data?.tracking_code || json.data?.vietship_order_id}) · Đã xếp hàng đợi báo khách.`
        })
        fetchData(true)
        if (selectedOrder?.id === orderId && json.data) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...json.data } : null))
        }
      } else {
        setToast({ type: 'warning', text: `Chưa đẩy Hỏa tốc được đơn #${orderId}: ${json.vietship_error || json.error || 'Không thể kết nối VietShip.'}` })
      }
    } catch {
      setToast({ type: 'warning', text: 'Không thể kết nối máy chủ khi đẩy Hỏa tốc.' })
    } finally {
      setPushingOrderId(null)
    }
  }

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedCode(text)
    setTimeout(() => setCopiedCode(null), 1600)
  }

  const channelCounts = ALL_CHANNELS.reduce<Record<string, number>>((acc, ch) => {
    const found = gold?.by_channel.find((c) => c.source_channel === ch)
    acc[ch] = found ? Number(found.total_orders || 0) : 0
    return acc
  }, {})

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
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
              <span className="font-display text-2xl font-bold text-white tabular-nums">{gold?.totals.total_orders ?? orders.length}</span>
              <span className="font-mono text-sm font-semibold text-zinc-200 tabular-nums">{Number(gold?.totals.gross_revenue ?? 0).toLocaleString('vi-VN')} đ</span>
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
            <span className="font-mono text-[10px] text-emerald-400 tabular-nums">{gold?.vietship_sync.success_rate_pct ?? 0}% OK</span>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">{gold?.totals.pushed_orders ?? 0}</span>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">{gold?.vietship_sync.success_count ?? 0}/{gold?.vietship_sync.total_attempts ?? 0} sync</span>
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
              <span className="font-display text-2xl font-bold text-[#38C6DF] tabular-nums">{gold?.overall_conversion_pct ?? 0}%</span>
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
                    onClick={() => setChannelFilter(active ? 'all' : ch)}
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

      <BatchControlBar
        batchSummary={batchSummary}
        fallbackPendingCount={gold?.totals.processing_orders ?? 0}
        countdownSec={countdownSec}
        dispatchingBatch={dispatchingBatch}
        canDispatch={isAdmin}
        onDispatchBatch={handleDispatchBatch}
      />

      {toast && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
          }`}
        >
          <span>{toast.text}</span>
          <Button type="button" variant="ghost" size="icon-xs" onClick={() => setToast(null)} aria-label="Đóng thông báo">
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-card border border-white/[0.08] rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[175px]">
            <Select value={channelFilter} onValueChange={setChannelFilter}>
              <SelectTrigger className="bg-background"><SelectValue placeholder="Tất cả 5 kênh" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả 5 kênh</SelectItem>
                <SelectItem value="landing_page">Landing Page</SelectItem>
                <SelectItem value="facebook">Facebook Messenger</SelectItem>
                <SelectItem value="zalo">Zalo Chat</SelectItem>
                <SelectItem value="shopee">Shopee</SelectItem>
                <SelectItem value="tiktok">TikTok Shop</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-[195px]">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="bg-background"><SelectValue placeholder="Tất cả trạng thái" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="draft">Đơn nháp</SelectItem>
                <SelectItem value="processing">Chờ gom đợt</SelectItem>
                <SelectItem value="dispatching">Đang đẩy đợt</SelectItem>
                <SelectItem value="pushed_to_vietship">Đã đẩy VietShip</SelectItem>
                <SelectItem value="cancelled">Đã hủy</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial min-w-[240px]">
          <div className="relative flex-1 sm:w-68 flex items-center">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã đơn, tên, SĐT, SKU, VNPOST..."
              className="bg-background pl-8"
            />
          </div>
          <Button type="button" variant="secondary" onClick={() => fetchData(false)} title="Tải lại bảng đơn hàng">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38C6DF]' : ''}`} strokeWidth={1.75} />
            <span>Làm mới</span>
          </Button>
        </div>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col min-h-[320px]">
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
              DANH SÁCH ĐƠN HÀNG TỔNG HỢP
            </span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] tabular-nums">{orders.length}</Badge>
          </div>
          <span className="font-mono text-[10px] text-zinc-500">Chọn dòng để xem chi tiết · Tự cập nhật 5s</span>
        </div>

        <div className="flex-1 overflow-auto">
          {loading && orders.length === 0 ? (
            <div className="p-4 space-y-2.5">{[1, 2, 3, 4, 5].map((n) => <Skeleton key={n} className="h-12 w-full rounded-lg" />)}</div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-xs text-zinc-500">Chưa có đơn hàng nào khớp bộ lọc hiện tại.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Mã đơn & Thời gian</TableHead>
                  <TableHead>Kênh</TableHead>
                  <TableHead>Khách hàng & Giao nhận</TableHead>
                  <TableHead>Sản phẩm (SKU)</TableHead>
                  <TableHead className="text-right">Tổng COD</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Vận đơn VietShip</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((ord) => {
                  const chMeta = CHANNEL_META[ord.source_channel] || { label: ord.source_channel, dotCls: 'bg-zinc-400' }
                  return (
                    <TableRow key={ord.id} onClick={() => void handleOpenOrderDetail(ord)} className="cursor-pointer">
                      <TableCell className="whitespace-nowrap">
                        <p className="font-mono font-medium text-[#38C6DF] text-[11px]">{ord.order_code}</p>
                        <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                          {new Date(ord.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="secondary" className="font-sans text-[10.5px]">
                          <span className={`w-1.5 h-1.5 rounded-full ${chMeta.dotCls}`} />{chMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[240px]">
                        <p className="font-medium text-zinc-100 truncate">{ord.shipping_name}</p>
                        <p className="font-mono text-[11px] text-zinc-300 mt-0.5">{ord.shipping_phone}</p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5" title={formatAddressDisplay(ord.shipping_address, ord.shipping_city)}>
                          {formatAddressDisplay(ord.shipping_address, ord.shipping_city)}
                        </p>
                      </TableCell>
                      <TableCell className="max-w-[250px]">
                        <div className="space-y-1">
                          {(ord.items || []).map((it, i) => (
                            <div key={it.id || i} className="text-[11px] leading-snug">
                              <span className="font-mono text-zinc-200 font-medium">{it.sku}</span>
                              <span className="font-mono text-[#38C6DF] font-semibold ml-1.5">×{it.quantity}</span>
                              <p className="text-[10.5px] text-zinc-500 truncate">{it.name}</p>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap font-mono font-semibold text-zinc-100 tabular-nums">
                        {Number(ord.total_amount || 0).toLocaleString('vi-VN')} đ
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{renderStatusBadge(ord.status)}</TableCell>
                      <TableCell className="whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {ord.tracking_code ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1">
                              <Badge variant="emerald" className="text-[11px] font-semibold">{ord.tracking_code}</Badge>
                              <Button type="button" variant="ghost" size="icon-xs" onClick={() => handleCopy(ord.tracking_code!)} aria-label="Sao chép mã vận đơn">
                                {copiedCode === ord.tracking_code ? <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} /> : <Copy className="w-3 h-3" strokeWidth={1.75} />}
                              </Button>
                            </div>
                            {ord.vietship_order_id && (
                              <p className="text-[10px] font-mono text-zinc-500 flex items-center gap-1.5">
                                <span>VietShip: {ord.vietship_order_id}</span>
                                {(trackingCounts[ord.tracking_code] || 0) > 1 && (
                                  <Badge variant="teal" className="px-1.5 py-0 text-[9.5px]">Gộp {trackingCounts[ord.tracking_code]} đơn</Badge>
                                )}
                              </p>
                            )}
                          </div>
                        ) : ord.status === 'processing' ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            onClick={() => handleExpressPush(ord.id)}
                            disabled={pushingOrderId === ord.id}
                            className="border-amber-500/35 text-amber-300 hover:bg-amber-500/15"
                          >
                            {pushingOrderId === ord.id ? <Loader2 className="w-3 h-3 animate-spin" strokeWidth={2} /> : <Zap className="w-3 h-3" strokeWidth={1.75} />}
                            <span>{pushingOrderId === ord.id ? 'Đang đẩy...' : 'Hỏa tốc'}</span>
                          </Button>
                        ) : (
                          <span className="font-mono text-[11px] text-zinc-600">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>

      <OrderDetailDialog
        order={selectedOrder}
        copiedCode={copiedCode}
        pushingOrderId={pushingOrderId}
        onClose={() => setSelectedOrder(null)}
        onCopy={handleCopy}
        onExpressPush={handleExpressPush}
      />
    </div>
  )
}

import { useState, useEffect, useCallback } from 'react'
import {
  Package,
  Truck,
  TrendingUp,
  Layers,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  X,
  Copy,
  Check,
  MapPin
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

type OrderItemSummary = {
  id?: number
  sku: string
  name: string
  quantity: number
  unit_price: number
}

type UnifiedOrder = {
  id: number
  order_code: string
  source_channel: string
  source_order_id: string | null
  customer_id: number | null
  status: string
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  total_amount: string | number
  vietship_order_id: string | null
  tracking_code: string | null
  note: string | null
  created_at: string
  updated_at: string | null
  items: OrderItemSummary[]
}

type ChannelStat = {
  source_channel: string
  total_orders: number
  draft_orders: number
  processing_orders: number
  pushed_orders: number
  cancelled_orders: number
  gross_revenue: string | number
}

type GoldSummary = {
  totals: {
    total_orders: number
    draft_orders: number
    processing_orders: number
    pushed_orders: number
    cancelled_orders: number
    gross_revenue: number
  }
  unique_customers: number
  overall_conversion_pct: number
  chat_stats: {
    total_conversations: number
    converted_conversations: number
  }
  vietship_sync: {
    total_attempts: number
    success_count: number
    failed_count: number
    success_rate_pct: number
  }
  by_channel: ChannelStat[]
}

const CHANNEL_META: Record<string, { label: string; dotCls: string }> = {
  landing_page: { label: 'Landing Page', dotCls: 'bg-emerald-400' },
  facebook: { label: 'Facebook', dotCls: 'bg-[#1877F2]' },
  zalo: { label: 'Zalo', dotCls: 'bg-[#38C6DF]' },
  shopee: { label: 'Shopee', dotCls: 'bg-orange-400' },
  tiktok: { label: 'TikTok Shop', dotCls: 'bg-rose-400' },
}

const ALL_CHANNELS = ['landing_page', 'facebook', 'zalo', 'shopee', 'tiktok']

function renderStatusBadge(status: string) {
  switch (status) {
    case 'draft':
      return (
        <Badge variant="amber">
          <Clock className="w-3 h-3" strokeWidth={1.75} />
          Đơn nháp
        </Badge>
      )
    case 'processing':
      return (
        <Badge variant="teal">
          <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
          Chờ đẩy kho
        </Badge>
      )
    case 'pushed_to_vietship':
      return (
        <Badge variant="emerald">
          <Truck className="w-3 h-3" strokeWidth={1.75} />
          Đã đẩy VietShip
        </Badge>
      )
    case 'cancelled':
      return (
        <Badge variant="destructive">
          <XCircle className="w-3 h-3" strokeWidth={1.75} />
          Đã hủy
        </Badge>
      )
    default:
      return <Badge variant="secondary">{status}</Badge>
  }
}

export default function OrdersDashboard() {
  const [orders, setOrders] = useState<UnifiedOrder[]>([])
  const [gold, setGold] = useState<GoldSummary | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [channelFilter, setChannelFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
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

      const [ordersRes, goldRes] = await Promise.all([
        fetch(`/api/orders?${qs.toString()}`),
        fetch('/api/orders/gold-summary')
      ])
      const [ordersJson, goldJson] = await Promise.all([ordersRes.json(), goldRes.json()])
      if (ordersJson?.success && Array.isArray(ordersJson.data)) {
        setOrders(ordersJson.data)
      }
      if (goldJson?.success && goldJson.data) {
        setGold(goldJson.data)
      }
    } catch {
      // Giữ nguyên dữ liệu hiện tại nếu lỗi mạng tạm thời
    } finally {
      if (!silent) setLoading(false)
    }
  }, [channelFilter, statusFilter, searchQuery])

  useEffect(() => {
    fetchData(false)
    const timer = setInterval(() => fetchData(true), 5000)
    return () => clearInterval(timer)
  }, [fetchData])

  const handleRetryPush = async (orderId: number) => {
    setPushingOrderId(orderId)
    setToast(null)
    try {
      const res = await fetch(`/api/orders/${orderId}/push-vietship`, { method: 'POST' })
      const json = await res.json()
      if (json.success) {
        setToast({
          type: 'success',
          text: `Đã đẩy thành công đơn #${orderId} sang VietShip (${json.data?.tracking_code || json.data?.vietship_order_id})`
        })
        fetchData(true)
        if (selectedOrder?.id === orderId && json.data) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...json.data } : null))
        }
      } else {
        setToast({
          type: 'warning',
          text: `Chưa đẩy được đơn #${orderId}: ${json.vietship_error || json.error || 'Kiểm tra dịch vụ VietShip Mock (Port 8001)'}`
        })
      }
    } catch {
      setToast({
        type: 'warning',
        text: 'Mất kết nối tới Backend khi đẩy VietShip.'
      })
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
      {/* 4 Thẻ KPI Tầng Gold bằng shadcn Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              TỔNG ĐƠN GOM
            </CardTitle>
            <span className="font-mono text-[10px] text-[#38C6DF] tabular-nums">
              {gold?.unique_customers ?? 0} khách
            </span>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-2xl font-bold text-white tabular-nums">
                {gold?.totals.total_orders ?? orders.length}
              </span>
              <span className="font-mono text-sm font-semibold text-zinc-200 tabular-nums">
                {Number(gold?.totals.gross_revenue ?? 0).toLocaleString('vi-VN')} đ
              </span>
            </div>
            <p className="font-mono text-[10px] text-zinc-500 tabular-nums">
              Nháp: {gold?.totals.draft_orders ?? 0} · Chờ kho: {gold?.totals.processing_orders ?? 0} · Hủy: {gold?.totals.cancelled_orders ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              ĐỒNG BỘ VIETSHIP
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
            <p className="font-mono text-[10px] text-zinc-500 truncate">
              view: v_sync_audit_summary
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              CHUYỂN ĐỔI CHAT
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
            <p className="font-mono text-[10px] text-zinc-500 truncate">
              view: v_chat_conversion_rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              PHÂN BỔ 5 KÊNH
            </CardTitle>
            <span className="font-mono text-[10px] text-zinc-500">v_orders_by_channel</span>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {ALL_CHANNELS.map((ch) => {
                const meta = CHANNEL_META[ch]
                const count = channelCounts[ch] || 0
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
                    <span className="font-mono text-[10px] text-zinc-400">{count}</span>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Toast thông báo hành động */}
      {toast && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
          }`}
        >
          <span>{toast.text}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      )}

      {/* Thanh Bộ lọc bằng shadcn Radix Select + Input + Button */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-card border border-white/[0.08] rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[175px]">
            <Select value={channelFilter} onValueChange={setChannelFilter}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Tất cả 5 kênh" />
              </SelectTrigger>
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
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Tất cả trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="draft">Đơn nháp (draft)</SelectItem>
                <SelectItem value="processing">Chờ đẩy kho (processing)</SelectItem>
                <SelectItem value="pushed_to_vietship">Đã đẩy VietShip</SelectItem>
                <SelectItem value="cancelled">Đã hủy (cancelled)</SelectItem>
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
          <Button
            type="button"
            variant="secondary"
            onClick={() => fetchData(false)}
            title="Tải lại bảng đơn hàng"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38C6DF]' : ''}`} strokeWidth={1.75} />
            <span>Làm mới</span>
          </Button>
        </div>
      </div>

      {/* Bảng Danh sách Đơn hàng Gom bằng shadcn Table */}
      <Card className="flex-1 overflow-hidden flex flex-col min-h-[320px]">
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
              DANH SÁCH ĐƠN HÀNG TỔNG HỢP
            </span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] tabular-nums">
              {orders.length}
            </Badge>
          </div>
          <span className="font-mono text-[10px] text-zinc-500">CLICK DÒNG ĐỂ XEM CHI TIẾT · AUTO-SYNC 5S</span>
        </div>

        <div className="flex-1 overflow-auto">
          {loading && orders.length === 0 ? (
            <div className="p-4 space-y-2.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Skeleton key={n} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center text-xs text-zinc-500">
              Chưa có đơn hàng nào khớp bộ lọc hiện tại.
            </div>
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
                  const chMeta = CHANNEL_META[ord.source_channel] || {
                    label: ord.source_channel,
                    dotCls: 'bg-zinc-400'
                  }
                  return (
                    <TableRow
                      key={ord.id}
                      onClick={() => setSelectedOrder(ord)}
                      className="cursor-pointer"
                    >
                      <TableCell className="whitespace-nowrap">
                        <p className="font-mono font-medium text-[#38C6DF] text-[11px]">{ord.order_code}</p>
                        <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                          {new Date(ord.created_at).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="secondary" className="font-sans text-[10.5px]">
                          <span className={`w-1.5 h-1.5 rounded-full ${chMeta.dotCls}`} />
                          {chMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[240px]">
                        <p className="font-medium text-zinc-100 truncate">{ord.shipping_name}</p>
                        <p className="font-mono text-[11px] text-zinc-300 mt-0.5">{ord.shipping_phone}</p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5" title={`${ord.shipping_address}, ${ord.shipping_city}`}>
                          {ord.shipping_address}{ord.shipping_city && ord.shipping_city !== 'Chưa rõ' ? `, ${ord.shipping_city}` : ''}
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
                      <TableCell className="whitespace-nowrap">
                        {renderStatusBadge(ord.status)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {ord.tracking_code ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1">
                              <Badge variant="emerald" className="text-[11px] font-semibold">
                                {ord.tracking_code}
                              </Badge>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => handleCopy(ord.tracking_code!)}
                                aria-label="Sao chép mã vận đơn"
                              >
                                {copiedCode === ord.tracking_code ? (
                                  <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} />
                                ) : (
                                  <Copy className="w-3 h-3" strokeWidth={1.75} />
                                )}
                              </Button>
                            </div>
                            {ord.vietship_order_id && (
                              <p className="text-[10px] font-mono text-zinc-500">Kho: {ord.vietship_order_id}</p>
                            )}
                          </div>
                        ) : ord.status === 'processing' ? (
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => handleRetryPush(ord.id)}
                            disabled={pushingOrderId === ord.id}
                          >
                            <RefreshCw className={`w-3 h-3 ${pushingOrderId === ord.id ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                            <span>{pushingOrderId === ord.id ? 'Đang đẩy...' : 'Đẩy VietShip'}</span>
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

      {/* shadcn Dialog xem nhanh chi tiết đơn hàng */}
      <Dialog open={!!selectedOrder} onOpenChange={(open) => { if (!open) setSelectedOrder(null) }}>
        <DialogContent className="max-w-lg">
          {selectedOrder && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 flex-wrap pr-6">
                  <DialogTitle className="font-mono text-sm text-[#38C6DF]">
                    {selectedOrder.order_code}
                  </DialogTitle>
                  {renderStatusBadge(selectedOrder.status)}
                </div>
                <DialogDescription>
                  Tạo lúc {new Date(selectedOrder.created_at).toLocaleString('vi-VN')} · Kênh{' '}
                  <span className="text-zinc-200 font-medium">
                    {CHANNEL_META[selectedOrder.source_channel]?.label || selectedOrder.source_channel}
                  </span>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                    <MapPin className="w-3 h-3 text-zinc-500" strokeWidth={1.75} />
                    <span>GIAO NHẬN</span>
                  </div>
                  <p className="font-medium text-zinc-100">
                    {selectedOrder.shipping_name} ·{' '}
                    <span className="font-mono text-[#38C6DF]">{selectedOrder.shipping_phone}</span>
                  </p>
                  <p className="text-zinc-400 leading-relaxed">
                    {selectedOrder.shipping_address}
                    {selectedOrder.shipping_city && selectedOrder.shipping_city !== 'Chưa rõ'
                      ? `, ${selectedOrder.shipping_city}`
                      : ''}
                  </p>
                  {selectedOrder.note && (
                    <p className="text-[11px] text-zinc-500 pt-1 border-t border-white/[0.06]">
                      Ghi chú: {selectedOrder.note}
                    </p>
                  )}
                </div>

                <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                    SẢN PHẨM ({selectedOrder.items?.length || 0})
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {(selectedOrder.items || []).map((it, idx) => (
                      <div key={it.id || idx} className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] text-[#38C6DF]">{it.sku}</span>
                          <p className="text-zinc-300 truncate">{it.name}</p>
                        </div>
                        <div className="text-right font-mono shrink-0 tabular-nums">
                          <span className="text-zinc-200">×{it.quantity}</span>
                          <p className="text-[10.5px] text-zinc-400">
                            {(Number(it.unit_price) * Number(it.quantity)).toLocaleString('vi-VN')} đ
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between font-medium">
                    <span className="text-zinc-400">Tổng COD</span>
                    <span className="font-mono text-sm font-bold text-white tabular-nums">
                      {Number(selectedOrder.total_amount || 0).toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                </div>

                {selectedOrder.tracking_code && (
                  <div className="rounded-lg bg-[#0E1916] border border-emerald-500/25 p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase text-emerald-300">Vận đơn VietShip</p>
                      <p className="font-mono text-xs font-semibold text-zinc-100 mt-0.5">
                        {selectedOrder.tracking_code}
                        {selectedOrder.vietship_order_id ? ` (${selectedOrder.vietship_order_id})` : ''}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleCopy(selectedOrder.tracking_code!)}
                    >
                      {copiedCode === selectedOrder.tracking_code ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2} />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Sao chép</span>
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>

              <DialogFooter>
                {selectedOrder.status === 'processing' && !selectedOrder.tracking_code && (
                  <Button
                    type="button"
                    onClick={() => handleRetryPush(selectedOrder.id)}
                    disabled={pushingOrderId === selectedOrder.id}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${pushingOrderId === selectedOrder.id ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                    <span>{pushingOrderId === selectedOrder.id ? 'Đang đẩy...' : 'Đẩy sang VietShip'}</span>
                  </Button>
                )}
                <Button type="button" variant="secondary" onClick={() => setSelectedOrder(null)}>
                  Đóng
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

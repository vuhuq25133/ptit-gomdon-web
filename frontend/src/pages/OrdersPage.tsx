import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useAuth } from '@/providers/AuthProvider'
import GoldKpiCards from '@/components/orders-dashboard/GoldKpiCards'
import BatchControlBar from '@/components/orders-dashboard/BatchControlBar'
import OrdersTable from '@/components/orders-dashboard/OrdersTable'
import OrderDetailDialog from '@/components/orders-dashboard/OrderDetailDialog'
import type { BatchSummary, GoldSummary, UnifiedOrder } from '@/components/orders-dashboard/orderDashboardShared'

// Page 3: Bảng điều khiển Đơn hàng gom, KPI tầng Gold & Đợt vận chuyển Cut-off
export default function OrdersPage() {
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

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      <GoldKpiCards
        gold={gold}
        ordersFallbackCount={orders.length}
        channelFilter={channelFilter}
        onToggleChannel={setChannelFilter}
      />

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
                <SelectItem value="packed">Đã đóng gói</SelectItem>
                <SelectItem value="shipping">Đang giao hàng</SelectItem>
                <SelectItem value="delivered">Đã giao</SelectItem>
                <SelectItem value="returned">Hoàn hàng</SelectItem>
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

      <OrdersTable
        orders={orders}
        loading={loading}
        copiedCode={copiedCode}
        pushingOrderId={pushingOrderId}
        canExpressPush={isAdmin}
        onSelectOrder={(ord) => void handleOpenOrderDetail(ord)}
        onCopyTracking={handleCopy}
        onExpressPush={handleExpressPush}
      />

      <OrderDetailDialog
        order={selectedOrder}
        copiedCode={copiedCode}
        pushingOrderId={pushingOrderId}
        canExpressPush={isAdmin}
        onClose={() => setSelectedOrder(null)}
        onCopy={handleCopy}
        onExpressPush={handleExpressPush}
      />
    </div>
  )
}

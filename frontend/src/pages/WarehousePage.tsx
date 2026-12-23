import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Box,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Truck,
  Warehouse,
  X,
  Zap
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import BatchControlBar from '@/components/orders-dashboard/BatchControlBar'
import {
  CHANNEL_META,
  formatAddressDisplay,
  renderStatusBadge,
  renderWarehouseStatusBadge,
  type BatchSummary,
  type OrderItemSummary
} from '@/components/orders-dashboard/orderDashboardShared'
import { useAuth } from '@/providers/AuthProvider'

type WarehouseInfo = {
  warehouse_code: string
  warehouse_name: string
  address: string
  phone: string
}

type InventoryRow = {
  sku: string
  base_code: string
  product_name: string
  category: string
  size: string
  unit_price: number
  base_stock: number
  sold_qty: number
  reserved_qty: number
  available_stock: number
  low_stock_threshold: number
  is_low_stock: boolean
  is_out_of_stock: boolean
  image_url: string
  updated_at: string
}

type InventorySummary = {
  total_skus: number
  total_base_stock: number
  total_available: number
  total_sold: number
  low_stock_count: number
  out_of_stock_count: number
}

type FulfillmentRow = {
  fulfillment_id: number
  order_id: number
  warehouse_status: 'pending_pick' | 'picking' | 'packed_ready' | 'handed_over'
  warehouse_code: string
  packer_name: string | null
  package_weight_gram: number | null
  warehouse_note: string | null
  packed_at: string | null
  handed_over_at: string | null
  order_code: string
  source_channel: string
  order_status: string
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  subtotal_amount: number | string
  discount_amount: number | string
  promotion_code: string | null
  total_amount: number | string
  vietship_order_id: string | null
  tracking_code: string | null
  order_note: string | null
  created_at: string
  items: OrderItemSummary[]
}

type StockMovementRow = {
  id: number
  sku: string
  product_name: string
  movement_type: string
  quantity_delta: number
  balance_after: number
  reference_order_code: string | null
  note: string | null
  actor: string | null
  created_at: string
}

type WarehouseSection = 'fulfillments' | 'inventory' | 'movements'

const MOVEMENT_LABEL: Record<string, { label: string; variant: 'emerald' | 'amber' | 'teal' | 'destructive' | 'secondary' }> = {
  import: { label: 'Nhập kho', variant: 'emerald' },
  adjust: { label: 'Điều chỉnh', variant: 'amber' },
  sale: { label: 'Xuất bán / Giữ tồn', variant: 'teal' },
  cancel_restore: { label: 'Hoàn hủy đơn', variant: 'secondary' },
  return_restore: { label: 'Hoàn trả hàng', variant: 'destructive' }
}

const INV_PAGE_SIZE = 25

function isExpressRequestedNote(note?: string | null): boolean {
  if (!note) return false
  return /(\[hỏa tốc\]|hỏa tốc|hoa toc|giao gấp|cần gấp)/i.test(note)
}

function cleanOrderNoteForDisplay(note?: string | null): string {
  const s = (note || '').trim()
  if (!s) return ''
  if (/^Đơn nháp (Facebook|Zalo) (sinh tự động|cập nhật) từ hội thoại$/i.test(s)) return ''
  return s
}

export default function WarehousePage() {
  const { canManageWarehouse, refreshSession } = useAuth()
  const [section, setSection] = useState<WarehouseSection>('fulfillments')
  const [warehouseInfo, setWarehouseInfo] = useState<WarehouseInfo>({
    warehouse_code: 'WH-HN-01',
    warehouse_name: 'Kho Trung tâm Hà Nội (WH-HN-01)',
    address: 'Tầng 1, Cụm Kho Vận Cầu Giấy, Quận Cầu Giấy, Hà Nội',
    phone: '024 3888 2026'
  })

  // Dữ liệu tồn kho
  const [invRows, setInvRows] = useState<InventoryRow[]>([])
  const [invSummary, setInvSummary] = useState<InventorySummary | null>(null)
  const [invSearch, setInvSearch] = useState('')
  const [invCategory, setInvCategory] = useState('all')
  const [invLowOnly, setInvLowOnly] = useState(false)
  const [invPage, setInvPage] = useState(1)

  // Dữ liệu phiếu đóng gói 5 kênh
  const [fulfillments, setFulfillments] = useState<FulfillmentRow[]>([])
  const [fulCounts, setFulCounts] = useState({ pending_pick: 0, picking: 0, packed_ready: 0, handed_over: 0, total: 0 })
  const [fulStatus, setFulStatus] = useState('all')
  const [fulChannel, setFulChannel] = useState('all')
  const [fulSearch, setFulSearch] = useState('')
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null)
  const [pushingOrderId, setPushingOrderId] = useState<number | null>(null)

  // Dữ liệu sổ cái kho
  const [movements, setMovements] = useState<StockMovementRow[]>([])
  const [movSku, setMovSku] = useState('')
  const [movType, setMovType] = useState('all')

  // Điều phối đợt gom Cut-off (dùng chung cho vai trò warehouse & admin)
  const [batchSummary, setBatchSummary] = useState<BatchSummary | null>(null)
  const [countdownSec, setCountdownSec] = useState(0)
  const [dispatchingBatch, setDispatchingBatch] = useState(false)

  // Trạng thái chung & Dialog
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState<{ type: 'success' | 'warning'; text: string } | null>(null)

  // Dialog nhập/điều chỉnh tồn kho
  const [stockModalItem, setStockModalItem] = useState<InventoryRow | null>(null)
  const [stockMoveType, setStockMoveType] = useState<'import' | 'adjust'>('import')
  const [stockDelta, setStockDelta] = useState('20')
  const [stockUnitPrice, setStockUnitPrice] = useState('')
  const [stockLowThresh, setStockLowThresh] = useState('')
  const [stockNote, setStockNote] = useState('')
  const [submittingStock, setSubmittingStock] = useState(false)

  // Dialog phiếu đóng gói (Packing Slip)
  const [slipOrder, setSlipOrder] = useState<FulfillmentRow | null>(null)
  const [slipWeight, setSlipWeight] = useState('500')
  const [slipNote, setSlipNote] = useState('')
  const [savingSlip, setSavingSlip] = useState(false)
  const [slipFeedback, setSlipFeedback] = useState<{ type: 'success' | 'warning'; text: string } | null>(null)

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const movParams = new URLSearchParams({ limit: '100' })
      if (movSku.trim()) movParams.set('sku', movSku.trim())
      if (movType !== 'all') movParams.set('type', movType)

      const [invRes, fulRes, movRes, batchRes] = await Promise.all([
        fetch('/api/warehouse/inventory'),
        fetch('/api/warehouse/fulfillments'),
        fetch(`/api/warehouse/movements?${movParams.toString()}`),
        fetch('/api/orders/batch/summary').catch(() => null)
      ])

      if (invRes.status === 401 || fulRes.status === 401) {
        void refreshSession()
        return
      }

      const [invJson, fulJson, movJson] = await Promise.all([
        invRes.json().catch(() => null),
        fulRes.json().catch(() => null),
        movRes.json().catch(() => null)
      ])

      if (invJson?.success) {
        setInvRows(invJson.data || [])
        setInvSummary(invJson.summary || null)
        if (invJson.warehouse) setWarehouseInfo(invJson.warehouse)
      }
      if (fulJson?.success) {
        setFulfillments(fulJson.data || [])
        if (fulJson.counts) setFulCounts(fulJson.counts)
      }
      if (movJson?.success) {
        setMovements(movJson.data || [])
      }
      if (batchRes && batchRes.ok) {
        const batchJson = await batchRes.json().catch(() => null)
        if (batchJson?.success) {
          setBatchSummary(batchJson)
          setCountdownSec(Number(batchJson.schedule?.seconds_until_cutoff || 0))
        }
      }
    } catch {
      // Giữ nguyên dữ liệu hiện tại nếu mất mạng tạm thời
    } finally {
      if (!silent) setLoading(false)
    }
  }, [movSku, movType, refreshSession])

  useEffect(() => {
    void fetchAll(false)
    const timer = setInterval(() => void fetchAll(true), 8000)
    return () => clearInterval(timer)
  }, [fetchAll])

  useEffect(() => {
    const tick = setInterval(() => setCountdownSec((p) => (p > 0 ? p - 1 : 0)), 1000)
    return () => clearInterval(tick)
  }, [])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const r of invRows) {
      if (r.category) set.add(r.category)
    }
    return Array.from(set).sort()
  }, [invRows])

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase()
    return invRows.filter((r) => {
      if (invCategory !== 'all' && r.category !== invCategory) return false
      if (invLowOnly && !r.is_low_stock && !r.is_out_of_stock) return false
      if (q) {
        const hay = `${r.sku} ${r.product_name} ${r.category} ${r.size}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [invRows, invSearch, invCategory, invLowOnly])

  const invTotalPages = Math.max(1, Math.ceil(filteredInventory.length / INV_PAGE_SIZE))
  const paginatedInventory = useMemo(() => {
    const safePage = Math.min(invPage, invTotalPages)
    const start = (safePage - 1) * INV_PAGE_SIZE
    return filteredInventory.slice(start, start + INV_PAGE_SIZE)
  }, [filteredInventory, invPage, invTotalPages])

  const filteredFulfillments = useMemo(() => {
    const q = fulSearch.trim().toLowerCase()
    return fulfillments.filter((r) => {
      if (fulStatus !== 'all' && r.warehouse_status !== fulStatus) return false
      if (fulChannel !== 'all' && r.source_channel !== fulChannel) return false
      if (q) {
        const hay = `${r.order_code} ${r.shipping_name} ${r.shipping_phone} ${r.tracking_code || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [fulfillments, fulStatus, fulChannel, fulSearch])

  const openStockModal = (item: InventoryRow) => {
    setStockModalItem(item)
    setStockMoveType('import')
    setStockDelta('20')
    setStockUnitPrice(String(item.unit_price))
    setStockLowThresh(String(item.low_stock_threshold))
    setStockNote('')
  }

  const handleSubmitStockAdjust = async () => {
    if (!stockModalItem || submittingStock) return
    const deltaNum = parseInt(stockDelta, 10)
    if (!Number.isInteger(deltaNum) || deltaNum === 0) {
      setToast({ type: 'warning', text: 'Số lượng nhập/điều chỉnh phải là số nguyên khác 0.' })
      return
    }
    setSubmittingStock(true)
    setToast(null)
    try {
      const res = await fetch('/api/warehouse/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: stockModalItem.sku,
          movement_type: stockMoveType,
          quantity_delta: deltaNum,
          unit_price: stockUnitPrice.trim() ? Number(stockUnitPrice) : undefined,
          low_stock_threshold: stockLowThresh.trim() ? parseInt(stockLowThresh, 10) : undefined,
          note: stockNote.trim() || undefined
        })
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json?.success) {
        setToast({
          type: 'success',
          text: `Đã cập nhật tồn kho ${stockModalItem.sku} (${deltaNum > 0 ? `+${deltaNum}` : deltaNum}) · Khả dụng mới: ${json.item?.available_stock}`
        })
        setStockModalItem(null)
        await fetchAll(true)
      } else {
        setToast({ type: 'warning', text: json?.error || 'Không thể cập nhật tồn kho.' })
      }
    } catch {
      setToast({ type: 'warning', text: 'Lỗi kết nối máy chủ khi nhập/điều chỉnh kho.' })
    } finally {
      setSubmittingStock(false)
    }
  }

  const handleAdvanceFulfillment = async (
    row: FulfillmentRow,
    nextStatus: FulfillmentRow['warehouse_status'],
    extra?: { weight?: number; note?: string }
  ) => {
    setUpdatingOrderId(row.order_id)
    setToast(null)
    try {
      const res = await fetch(`/api/warehouse/fulfillments/${row.order_id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          package_weight_gram: extra?.weight ?? row.package_weight_gram ?? 500,
          note: extra?.note !== undefined ? extra.note : row.warehouse_note ?? undefined
        })
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json?.success) {
        const savedWeight = json.data?.package_weight_gram ?? extra?.weight ?? row.package_weight_gram
        const savedNote = json.data?.note ?? (extra?.note !== undefined ? extra.note : row.warehouse_note)
        setToast({ type: 'success', text: `Đã cập nhật phiếu kho đơn ${row.order_code} (${savedWeight || 500}g).` })
        if (slipOrder && slipOrder.order_id === row.order_id) {
          setSlipOrder((prev) => (prev ? { ...prev, warehouse_status: nextStatus, package_weight_gram: savedWeight, warehouse_note: savedNote } : null))
          setSlipFeedback({ type: 'success', text: `Đã lưu cân nặng ${savedWeight || 500}g thành công.` })
        }
        await fetchAll(true)
      } else {
        const errText = json?.error || 'Không thể cập nhật phiếu kho.'
        setToast({ type: 'warning', text: errText })
        if (slipOrder && slipOrder.order_id === row.order_id) {
          setSlipFeedback({ type: 'warning', text: errText })
        }
      }
    } catch {
      const errText = 'Lỗi kết nối khi cập nhật trạng thái kho.'
      setToast({ type: 'warning', text: errText })
      if (slipOrder && slipOrder.order_id === row.order_id) {
        setSlipFeedback({ type: 'warning', text: errText })
      }
    } finally {
      setUpdatingOrderId(null)
    }
  }

  const handleDispatchBatch = async () => {
    if (dispatchingBatch) return
    setDispatchingBatch(true)
    setToast(null)
    try {
      const json = await (await fetch('/api/orders/batch/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger: 'manual' })
      })).json()
      if (json.success) {
        if (json.dispatched_orders > 0) {
          const saveNote = json.merged_savings > 0 ? ` (gộp tiết kiệm ${json.merged_savings} kiện)` : ''
          setToast({
            type: 'success',
            text: `Đẩy đợt ${json.batch_id} thành công: ${json.dispatched_orders} đơn -> ${json.dispatched_parcels} kiện${saveNote}.`
          })
        } else {
          setToast({ type: 'warning', text: json.message || 'Hiện không có đơn chờ gom đợt.' })
        }
        await fetchAll(true)
      } else {
        setToast({ type: 'warning', text: json.error || 'Chưa đẩy được đợt vận chuyển.' })
      }
    } catch {
      setToast({ type: 'warning', text: 'Không thể kết nối máy chủ khi đẩy đợt.' })
    } finally {
      setDispatchingBatch(false)
    }
  }

  const handleExpressPush = async (row: FulfillmentRow) => {
    setPushingOrderId(row.order_id)
    setToast(null)
    try {
      const json = await (await fetch(`/api/orders/${row.order_id}/express-push`, { method: 'POST' })).json()
      if (json.success) {
        setToast({
          type: 'success',
          text: `Đẩy Hỏa tốc đơn ${row.order_code} thành công (${json.data?.tracking_code || json.data?.vietship_order_id}).`
        })
        await fetchAll(true)
      } else {
        setToast({ type: 'warning', text: json.vietship_error || json.error || 'Chưa đẩy Hỏa tốc được.' })
      }
    } catch {
      setToast({ type: 'warning', text: 'Lỗi kết nối khi đẩy Hỏa tốc.' })
    } finally {
      setPushingOrderId(null)
    }
  }

  const openPackingSlip = (row: FulfillmentRow) => {
    setSlipOrder(row)
    setSlipWeight(String(row.package_weight_gram || 500))
    setSlipNote(row.warehouse_note || '')
    setSlipFeedback(null)
  }

  const handleSaveSlipMetadata = async () => {
    if (!slipOrder || savingSlip) return
    const parsedWeight = parseInt(slipWeight, 10)
    if (!Number.isInteger(parsedWeight) || parsedWeight <= 0 || parsedWeight > 50000) {
      setSlipFeedback({ type: 'warning', text: 'Cân nặng gói hàng phải từ 1 đến 50.000 gram.' })
      return
    }
    setSavingSlip(true)
    setSlipFeedback(null)
    try {
      await handleAdvanceFulfillment(slipOrder, slipOrder.warehouse_status, {
        weight: parsedWeight,
        note: slipNote
      })
    } finally {
      setSavingSlip(false)
    }
  }

  const previewNewBase = stockModalItem ? stockModalItem.base_stock + (parseInt(stockDelta, 10) || 0) : 0
  const previewNewAvail = stockModalItem ? previewNewBase - stockModalItem.sold_qty : 0

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      {/* Header Kho cố định + 4 thẻ tổng quan kho */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-card border border-white/[0.08] rounded-xl px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#17191D] border border-white/[0.08] flex items-center justify-center shrink-0">
            <Warehouse className="w-4 h-4 text-[#38C6DF]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-zinc-100">
                {warehouseInfo.warehouse_name}
              </h1>
              <Badge variant="teal" className="font-mono text-[10px] py-0 px-1.5">{warehouseInfo.warehouse_code}</Badge>
            </div>
            <p className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5 truncate">
              <MapPin className="w-3 h-3 text-zinc-500 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{warehouseInfo.address} · ĐT: {warehouseInfo.phone}</span>
            </p>
          </div>
        </div>

        <Button type="button" variant="secondary" size="sm" onClick={() => void fetchAll(false)}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38C6DF]' : ''}`} strokeWidth={1.75} />
          <span>Làm mới kho</span>
        </Button>
      </div>

      <div className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />TỒN KHO KHẢ DỤNG
            </CardTitle>
            <span className="font-mono text-[10px] text-[#38C6DF] tabular-nums">{invSummary?.total_skus ?? 0} SKU</span>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-2xl font-bold text-white tabular-nums">
                {(invSummary?.total_available ?? 0).toLocaleString('vi-VN')}
              </span>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                Đã bán/giữ: {invSummary?.total_sold ?? 0}
              </span>
            </div>
            <p className="font-mono text-[10px] text-zinc-500">Tổng tồn gốc: {(invSummary?.total_base_stock ?? 0).toLocaleString('vi-VN')} sản phẩm</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} />CẢNH BÁO TỒN THẤP
            </CardTitle>
            <span className="font-mono text-[10px] text-red-400 tabular-nums">
              {invSummary?.out_of_stock_count ?? 0} hết hàng
            </span>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-2xl font-bold text-amber-300 tabular-nums">
                {(invSummary?.low_stock_count ?? 0) + (invSummary?.out_of_stock_count ?? 0)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => { setSection('inventory'); setInvLowOnly(true); setInvPage(1) }}
                className="text-[11px] text-[#38C6DF] px-1.5"
              >
                Lọc ngay
              </Button>
            </div>
            <p className="font-mono text-[10px] text-zinc-500">Sắp hết: {invSummary?.low_stock_count ?? 0} SKU · Hết hàng: {invSummary?.out_of_stock_count ?? 0} SKU</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />PHIẾU CHỜ SOẠN / ĐÓNG
            </CardTitle>
            <span className="font-mono text-[10px] text-zinc-400">5 kênh bán</span>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-2xl font-bold text-[#38C6DF] tabular-nums">
                {fulCounts.pending_pick + fulCounts.picking}
              </span>
              <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                Đang soạn: {fulCounts.picking}
              </span>
            </div>
            <p className="font-mono text-[10px] text-zinc-500">Chờ soạn: {fulCounts.pending_pick} · Đã đóng gói: {fulCounts.packed_ready}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />ĐÃ BÀN GIAO VẬN CHUYỂN
            </CardTitle>
            <span className="font-mono text-[10px] text-emerald-400 tabular-nums">{fulCounts.total} phiếu</span>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
                {fulCounts.handed_over}
              </span>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                Sẵn bàn giao: {fulCounts.packed_ready}
              </span>
            </div>
            <p className="font-mono text-[10px] text-zinc-500">Đồng bộ trực tiếp với đợt gom VietShip</p>
          </CardContent>
        </Card>
      </div>

      {/* Thanh gom đợt Cut-off ngay tại giao diện Kho để Quản lý kho chủ động đẩy lô */}
      <div className="no-print">
        <BatchControlBar
          batchSummary={batchSummary}
          fallbackPendingCount={0}
          countdownSec={countdownSec}
          dispatchingBatch={dispatchingBatch}
          canDispatch={canManageWarehouse}
          onDispatchBatch={handleDispatchBatch}
        />
      </div>

      {toast && (
        <div
          className={`no-print px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
          }`}
        >
          <span>{toast.text}</span>
          <Button type="button" variant="ghost" size="icon-xs" onClick={() => setToast(null)}>
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      )}

      {/* Bộ chuyển 3 khu vực tác vụ kho */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Tabs value={section} onValueChange={(v) => setSection(v as WarehouseSection)}>
          <TabsList className="p-1 gap-1">
            <TabsTrigger value="fulfillments" className="px-3 py-1 text-xs">
              <Package className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Phiếu đóng gói 5 kênh ({fulCounts.total})</span>
            </TabsTrigger>
            <TabsTrigger value="inventory" className="px-3 py-1 text-xs">
              <Box className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Tồn kho SKU ({invSummary?.total_skus ?? invRows.length})</span>
            </TabsTrigger>
            <TabsTrigger value="movements" className="px-3 py-1 text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Sổ cái kho ({movements.length})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* SECTION 1: PHIẾU ĐÓNG GÓI 5 KÊNH */}
      {section === 'fulfillments' && (
        <Card className="no-print flex-1 flex flex-col overflow-hidden min-h-[340px]">
          <div className="p-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-[165px]">
                <Select value={fulStatus} onValueChange={setFulStatus}>
                  <SelectTrigger className="bg-background"><SelectValue placeholder="Trạng thái kho" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả trạng thái kho</SelectItem>
                    <SelectItem value="pending_pick">Chờ soạn hàng</SelectItem>
                    <SelectItem value="picking">Đang soạn hàng</SelectItem>
                    <SelectItem value="packed_ready">Đã đóng gói</SelectItem>
                    <SelectItem value="handed_over">Đã bàn giao ĐVVC</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-[165px]">
                <Select value={fulChannel} onValueChange={setFulChannel}>
                  <SelectTrigger className="bg-background"><SelectValue placeholder="Kênh bán" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả 5 kênh</SelectItem>
                    <SelectItem value="landing_page">Web Storefront</SelectItem>
                    <SelectItem value="facebook">Facebook</SelectItem>
                    <SelectItem value="zalo">Zalo</SelectItem>
                    <SelectItem value="shopee">Shopee</SelectItem>
                    <SelectItem value="tiktok">TikTok Shop</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="relative w-full sm:w-64 flex items-center">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
              <Input
                value={fulSearch}
                onChange={(e) => setFulSearch(e.target.value)}
                placeholder="Tìm mã đơn, khách, SĐT, vận đơn..."
                className="bg-background pl-8"
              />
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            {loading && fulfillments.length === 0 ? (
              <div className="p-4 space-y-2.5">
                {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-12 w-full rounded-lg" />)}
              </div>
            ) : filteredFulfillments.length === 0 ? (
              <div className="p-10 text-center text-xs text-zinc-500">Không có phiếu kho nào khớp bộ lọc.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Đơn hàng &amp; Kênh</TableHead>
                    <TableHead>Người nhận</TableHead>
                    <TableHead>Danh sách soạn (SKU)</TableHead>
                    <TableHead>Trạng thái đơn &amp; Kho</TableHead>
                    <TableHead className="text-right">Thao tác kho</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredFulfillments.map((row) => {
                    const ch = CHANNEL_META[row.source_channel] || { label: row.source_channel, dotCls: 'bg-zinc-400' }
                    const isBusy = updatingOrderId === row.order_id
                    const cleanNote = cleanOrderNoteForDisplay(row.order_note)
                    const isUrgent = isExpressRequestedNote(cleanNote) && row.order_status === 'processing' && !row.tracking_code
                    return (
                      <TableRow key={row.fulfillment_id}>
                        <TableCell className="whitespace-nowrap">
                          <p className="font-mono text-[11px] font-semibold text-[#38C6DF]">{row.order_code}</p>
                          <div className="mt-1 flex items-center gap-1 flex-wrap">
                            <Badge variant="secondary" className="text-[10px]">
                              <span className={`w-1.5 h-1.5 rounded-full ${ch.dotCls}`} />
                              {ch.label}
                            </Badge>
                            {isUrgent && (
                              <Badge variant="amber" className="text-[10px] py-0 px-1.5">
                                <Zap className="w-2.5 h-2.5" strokeWidth={2} />
                                Ưu tiên Hỏa tốc
                              </Badge>
                            )}
                          </div>
                          {row.tracking_code && (
                            <p className="font-mono text-[10px] text-emerald-400 mt-1">{row.tracking_code}</p>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[230px]">
                          <p className="font-medium text-zinc-100 truncate">{row.shipping_name}</p>
                          <p className="font-mono text-[11px] text-zinc-300">{row.shipping_phone}</p>
                          <p className="text-[11px] text-zinc-500 truncate">{formatAddressDisplay(row.shipping_address, row.shipping_city)}</p>
                          {cleanNote && (
                            <p
                              className={`text-[10.5px] truncate mt-0.5 ${isUrgent ? 'text-amber-300 font-medium' : 'text-zinc-400'}`}
                              title={cleanNote}
                            >
                              Ghi chú: {cleanNote}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          <div className="space-y-1">
                            {(row.items || []).map((it, i) => (
                              <div key={it.id || i} className="text-[11px]">
                                <span className="font-mono text-zinc-100 font-medium">{it.sku}</span>
                                <span className="font-mono text-[#38C6DF] font-semibold ml-1.5">×{it.quantity}</span>
                                <p className="text-[10px] text-zinc-500 truncate">{it.name}</p>
                              </div>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            {renderStatusBadge(row.order_status)}
                            {renderWarehouseStatusBadge(row.warehouse_status)}
                            {row.package_weight_gram && (
                              <span className="font-mono text-[10px] text-zinc-500">{row.package_weight_gram}g</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                            {row.warehouse_status === 'pending_pick' && (
                              <Button
                                type="button"
                                size="xs"
                                variant="secondary"
                                disabled={isBusy}
                                onClick={() => void handleAdvanceFulfillment(row, 'picking')}
                              >
                                {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Box className="w-3 h-3" />}
                                <span>Bắt đầu soạn</span>
                              </Button>
                            )}
                            {row.warehouse_status === 'picking' && (
                              <Button
                                type="button"
                                size="xs"
                                disabled={isBusy}
                                onClick={() => void handleAdvanceFulfillment(row, 'packed_ready')}
                              >
                                {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Package className="w-3 h-3" />}
                                <span>Đóng gói xong</span>
                              </Button>
                            )}
                            {row.warehouse_status === 'packed_ready' && (
                              <Button
                                type="button"
                                size="xs"
                                variant="secondary"
                                disabled={isBusy}
                                onClick={() => void handleAdvanceFulfillment(row, 'handed_over')}
                              >
                                {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                                <span>Bàn giao ĐVVC</span>
                              </Button>
                            )}
                            {row.order_status === 'processing' && !row.tracking_code && (
                              <Button
                                type="button"
                                size="xs"
                                variant="express"
                                disabled={pushingOrderId === row.order_id}
                                onClick={() => void handleExpressPush(row)}
                                title="Đẩy Hỏa tốc ngay sang VietShip"
                              >
                                {pushingOrderId === row.order_id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                                <span>Hỏa tốc</span>
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() => openPackingSlip(row)}
                              title="Xem & in phiếu đóng gói"
                            >
                              <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>Phiếu in</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </Card>
      )}

      {/* SECTION 2: TỒN KHO 290 SKU */}
      {section === 'inventory' && (
        <Card className="no-print flex-1 flex flex-col overflow-hidden min-h-[380px]">
          <div className="p-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-[170px]">
                <Select value={invCategory} onValueChange={(v) => { setInvCategory(v); setInvPage(1) }}>
                  <SelectTrigger className="bg-background"><SelectValue placeholder="Danh mục" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả danh mục</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                variant={invLowOnly ? 'default' : 'secondary'}
                size="sm"
                onClick={() => { setInvLowOnly((p) => !p); setInvPage(1) }}
              >
                <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Sắp hết / Hết hàng</span>
              </Button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64 flex items-center">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
                <Input
                  value={invSearch}
                  onChange={(e) => { setInvSearch(e.target.value); setInvPage(1) }}
                  placeholder="Tìm mã SKU, tên sản phẩm, size..."
                  className="bg-background pl-8"
                />
              </div>
              <span className="font-mono text-[11px] text-zinc-400 whitespace-nowrap tabular-nums">
                {filteredInventory.length} SKU
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>SKU &amp; Sản phẩm</TableHead>
                  <TableHead>Danh mục / Size</TableHead>
                  <TableHead className="text-right">Đơn giá</TableHead>
                  <TableHead className="text-right">Tồn gốc</TableHead>
                  <TableHead className="text-right">Đã giữ/Bán</TableHead>
                  <TableHead className="text-right">Khả dụng</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedInventory.map((item) => (
                  <TableRow key={item.sku}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.product_name}
                            className="w-9 h-9 rounded object-cover border border-white/[0.08] bg-[#14161A] shrink-0"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded bg-[#14161A] border border-white/[0.08] flex items-center justify-center shrink-0">
                            <Box className="w-4 h-4 text-zinc-600" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-semibold text-[#38C6DF]">{item.sku}</p>
                          <p className="text-xs text-zinc-200 truncate max-w-[260px]">{item.product_name}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant="secondary" className="text-[10px] mr-1">{item.category}</Badge>
                      <Badge variant="outline" className="font-mono text-[10px]">{item.size}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-zinc-200 tabular-nums whitespace-nowrap">
                      {item.unit_price.toLocaleString('vi-VN')} đ
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-zinc-400 tabular-nums">
                      {item.base_stock}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-zinc-300 tabular-nums">
                      {item.sold_qty}
                      {item.reserved_qty > 0 && (
                        <span className="text-[10px] text-zinc-500 ml-1">(+{item.reserved_qty} nháp)</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Badge
                        variant={item.is_out_of_stock ? 'destructive' : item.is_low_stock ? 'amber' : 'emerald'}
                        className="font-mono tabular-nums"
                      >
                        {item.is_out_of_stock ? 'Hết hàng (0)' : `${item.available_stock} sẵn`}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button type="button" size="xs" variant="secondary" onClick={() => openStockModal(item)}>
                        <ArrowUpCircle className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />
                        <span>Nhập / Chỉnh</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="px-4 py-2.5 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono text-[11px] tabular-nums">
              Trang {Math.min(invPage, invTotalPages)} / {invTotalPages} ({filteredInventory.length} SKU)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                disabled={invPage <= 1}
                onClick={() => setInvPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </Button>
              <Button
                type="button"
                size="xs"
                variant="secondary"
                disabled={invPage >= invTotalPages}
                onClick={() => setInvPage((p) => Math.min(invTotalPages, p + 1))}
              >
                Sau
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* SECTION 3: SỔ CÁI KHO (STOCK MOVEMENTS) */}
      {section === 'movements' && (
        <Card className="no-print flex-1 flex flex-col overflow-hidden min-h-[340px]">
          <div className="p-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div className="w-[190px]">
              <Select value={movType} onValueChange={setMovType}>
                <SelectTrigger className="bg-background"><SelectValue placeholder="Loại biến động" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả biến động</SelectItem>
                  <SelectItem value="import">Nhập kho (import)</SelectItem>
                  <SelectItem value="adjust">Điều chỉnh (adjust)</SelectItem>
                  <SelectItem value="sale">Xuất bán / Giữ tồn (sale)</SelectItem>
                  <SelectItem value="cancel_restore">Hoàn hủy đơn</SelectItem>
                  <SelectItem value="return_restore">Hoàn trả hàng</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="relative w-full sm:w-64 flex items-center">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
              <Input
                value={movSku}
                onChange={(e) => setMovSku(e.target.value)}
                placeholder="Lọc theo mã SKU..."
                className="bg-background pl-8 font-mono uppercase"
              />
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            {movements.length === 0 ? (
              <div className="p-10 text-center text-xs text-zinc-500">Chưa có bản ghi sổ cái kho nào khớp bộ lọc.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Thời gian</TableHead>
                    <TableHead>SKU &amp; Sản phẩm</TableHead>
                    <TableHead>Loại biến động</TableHead>
                    <TableHead className="text-right">Thay đổi</TableHead>
                    <TableHead className="text-right">Tồn sau</TableHead>
                    <TableHead>Đơn tham chiếu / Ghi chú</TableHead>
                    <TableHead>Người thực hiện</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m) => {
                    const meta = MOVEMENT_LABEL[m.movement_type] || { label: m.movement_type, variant: 'secondary' as const }
                    const isPositive = Number(m.quantity_delta) > 0
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="font-mono text-[11px] text-zinc-400 whitespace-nowrap tabular-nums">
                          {new Date(m.created_at).toLocaleString('vi-VN', {
                            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
                          })}
                        </TableCell>
                        <TableCell>
                          <p className="font-mono text-[11px] font-semibold text-[#38C6DF]">{m.sku}</p>
                          <p className="text-[11px] text-zinc-400 truncate max-w-[220px]">{m.product_name}</p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={meta.variant} className="text-[10.5px]">{meta.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                          <span className={isPositive ? 'text-emerald-400' : 'text-rose-400'}>
                            {isPositive ? (
                              <ArrowUpCircle className="w-3 h-3 inline mr-1" />
                            ) : (
                              <ArrowDownCircle className="w-3 h-3 inline mr-1" />
                            )}
                            {isPositive ? `+${m.quantity_delta}` : m.quantity_delta}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-zinc-100 tabular-nums">
                          {m.balance_after}
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          {m.reference_order_code && (
                            <p className="font-mono text-[10.5px] text-zinc-200">{m.reference_order_code}</p>
                          )}
                          <p className="text-[11px] text-zinc-500 truncate">{m.note || '-'}</p>
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-zinc-300 whitespace-nowrap">
                          {m.actor || 'system'}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </Card>
      )}

      {/* DIALOG 1: NHẬP / ĐIỀU CHỈNH TỒN KHO */}
      <Dialog open={!!stockModalItem} onOpenChange={(open) => { if (!open) setStockModalItem(null) }}>
        <DialogContent className="max-w-md">
          {stockModalItem && (
            <>
              <DialogHeader>
                <DialogTitle className="font-mono text-sm text-[#38C6DF]">
                  Nhập / Điều chỉnh tồn kho · {stockModalItem.sku}
                </DialogTitle>
                <DialogDescription>{stockModalItem.product_name}</DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#0D0E11] border border-white/[0.08] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] text-zinc-500">Tồn gốc hiện tại</p>
                    <p className="font-mono text-sm font-semibold text-zinc-100 tabular-nums">{stockModalItem.base_stock}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500">Đang giữ/Bán</p>
                    <p className="font-mono text-sm font-semibold text-amber-300 tabular-nums">{stockModalItem.sold_qty}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500">Khả dụng hiện tại</p>
                    <p className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">{stockModalItem.available_stock}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">Loại phiếu</label>
                    <Select value={stockMoveType} onValueChange={(v) => setStockMoveType(v as 'import' | 'adjust')}>
                      <SelectTrigger className="bg-[#090A0C]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="import">Nhập bổ sung (import)</SelectItem>
                        <SelectItem value="adjust">Điều chỉnh kiểm kê (adjust)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">
                      Số lượng {stockMoveType === 'import' ? '(dương)' : '(+/-)'}
                    </label>
                    <Input
                      type="number"
                      value={stockDelta}
                      onChange={(e) => setStockDelta(e.target.value)}
                      className="bg-[#090A0C] font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">Đơn giá bán (VND)</label>
                    <Input
                      type="number"
                      value={stockUnitPrice}
                      onChange={(e) => setStockUnitPrice(e.target.value)}
                      className="bg-[#090A0C] font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">Ngưỡng cảnh báo thấp</label>
                    <Input
                      type="number"
                      value={stockLowThresh}
                      onChange={(e) => setStockLowThresh(e.target.value)}
                      className="bg-[#090A0C] font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-300 block">Ghi chú phiếu kho</label>
                  <Input
                    value={stockNote}
                    onChange={(e) => setStockNote(e.target.value)}
                    placeholder="VD: Nhập lô mới từ xưởng tháng 12"
                    className="bg-[#090A0C]"
                  />
                </div>

                <div className={`rounded-lg border px-3 py-2 flex items-center justify-between ${
                  previewNewAvail < 0
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : 'bg-[#0E8FA6]/10 border-[#0E8FA6]/30 text-[#38C6DF]'
                }`}>
                  <span>Dự kiến sau cập nhật:</span>
                  <span className="font-mono font-semibold tabular-nums">
                    Tồn gốc {previewNewBase} · Khả dụng {previewNewAvail}
                  </span>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setStockModalItem(null)} disabled={submittingStock}>
                  Hủy
                </Button>
                <Button type="button" onClick={() => void handleSubmitStockAdjust()} disabled={submittingStock || previewNewAvail < 0}>
                  {submittingStock ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Lưu phiếu kho</span>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: PHIẾU ĐÓNG GÓI (PACKING SLIP CÓ CHẾ ĐỘ IN) */}
      <Dialog open={!!slipOrder} onOpenChange={(open) => { if (!open) setSlipOrder(null) }}>
        <DialogContent className="max-w-lg packing-slip-print">
          {slipOrder && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between gap-2 pr-6">
                  <DialogTitle className="font-mono text-sm text-[#38C6DF]">
                    PHIẾU ĐÓNG GÓI · {slipOrder.order_code}
                  </DialogTitle>
                  {renderWarehouseStatusBadge(slipOrder.warehouse_status)}
                </div>
                <DialogDescription>
                  Kênh {CHANNEL_META[slipOrder.source_channel]?.label || slipOrder.source_channel} ·{' '}
                  Tạo lúc {new Date(slipOrder.created_at).toLocaleString('vi-VN')}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-2.5 space-y-1">
                    <p className="font-mono text-[10px] uppercase text-zinc-400">TỪ KHO XUẤT HÀNG</p>
                    <p className="font-semibold text-zinc-100">{warehouseInfo.warehouse_name}</p>
                    <p className="text-zinc-400">{warehouseInfo.address}</p>
                    <p className="font-mono text-zinc-300">{warehouseInfo.phone}</p>
                  </div>
                  <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-2.5 space-y-1">
                    <p className="font-mono text-[10px] uppercase text-zinc-400">ĐẾN NGƯỜI NHẬN</p>
                    <p className="font-semibold text-zinc-100">{slipOrder.shipping_name}</p>
                    <p className="font-mono text-[#38C6DF]">{slipOrder.shipping_phone}</p>
                    <p className="text-zinc-400">{formatAddressDisplay(slipOrder.shipping_address, slipOrder.shipping_city)}</p>
                    {cleanOrderNoteForDisplay(slipOrder.order_note) && (
                      <p className="text-[11px] text-amber-300 pt-1 border-t border-white/[0.06]">
                        Ghi chú đơn: {cleanOrderNoteForDisplay(slipOrder.order_note)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-zinc-400">DANH SÁCH HÀNG SOẠN</span>
                    {slipOrder.tracking_code && (
                      <span className="font-mono text-[11px] font-semibold text-emerald-400">
                        Vận đơn: {slipOrder.tracking_code}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {(slipOrder.items || []).map((it, idx) => (
                      <div key={it.id || idx} className="py-1.5 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-[11px] font-semibold text-zinc-100">{it.sku}</span>
                          <p className="text-[11px] text-zinc-400">{it.name}</p>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#38C6DF] tabular-nums">×{it.quantity}</span>
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between font-medium">
                    <span className="text-zinc-400">Thu hộ (COD)</span>
                    <span className="font-mono text-sm font-bold text-white tabular-nums">
                      {Number(slipOrder.total_amount || 0).toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                </div>

                {(() => {
                  const canEditSlip = slipOrder.warehouse_status === 'picking' || slipOrder.warehouse_status === 'packed_ready'
                  return (
                    <>
                      <div className="no-print grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] text-zinc-400 block">Cân nặng đóng gói (gram)</label>
                          <Input
                            type="number"
                            min={1}
                            max={50000}
                            disabled={!canEditSlip}
                            value={slipWeight}
                            onChange={(e) => { setSlipWeight(e.target.value); setSlipFeedback(null) }}
                            className="bg-[#090A0C] font-mono disabled:opacity-60"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-zinc-400 block">Ghi chú đóng gói</label>
                          <Input
                            disabled={!canEditSlip}
                            value={slipNote}
                            onChange={(e) => { setSlipNote(e.target.value); setSlipFeedback(null) }}
                            placeholder={canEditSlip ? 'VD: Bọc chống sốc 2 lớp' : 'Không có ghi chú'}
                            className="bg-[#090A0C] disabled:opacity-60"
                          />
                        </div>
                      </div>

                      {slipOrder.warehouse_status === 'pending_pick' && (
                        <div className="no-print rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                          <span>Đơn đang ở trạng thái Chờ soạn. Hãy bấm Bắt đầu soạn trước khi cân hàng &amp; lưu cân nặng.</span>
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            disabled={updatingOrderId === slipOrder.order_id}
                            onClick={() => void handleAdvanceFulfillment(slipOrder, 'picking')}
                            className="shrink-0"
                          >
                            Bắt đầu soạn
                          </Button>
                        </div>
                      )}

                      {slipOrder.warehouse_status === 'handed_over' && (
                        <div className="no-print rounded-md border border-white/[0.08] bg-[#14161A] px-2.5 py-1.5 text-[11px] text-zinc-400">
                          Kiện hàng đã bàn giao ĐVVC - thông tin cân nặng đã khóa chỉ đọc (chỉ hỗ trợ xem &amp; in lại phiếu).
                        </div>
                      )}
                    </>
                  )
                })()}

                {slipFeedback && (
                  <div
                    className={`no-print rounded-md border px-2.5 py-1.5 text-[11px] ${
                      slipFeedback.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    {slipFeedback.text}
                  </div>
                )}
              </div>

              <DialogFooter className="no-print">
                {(slipOrder.warehouse_status === 'picking' || slipOrder.warehouse_status === 'packed_ready') && (
                  <Button type="button" variant="secondary" onClick={() => void handleSaveSlipMetadata()} disabled={savingSlip}>
                    {savingSlip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Lưu cân nặng</span>
                  </Button>
                )}
                <Button type="button" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>In phiếu đóng gói</span>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

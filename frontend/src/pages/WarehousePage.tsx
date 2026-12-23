import { useCallback, useEffect, useState } from 'react'
import { Box, MapPin, Package, RefreshCw, SlidersHorizontal, Warehouse, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import BatchControlBar from '@/components/orders-dashboard/BatchControlBar'
import type { BatchSummary } from '@/components/orders-dashboard/orderDashboardShared'
import WarehouseDialogs from '@/components/warehouse/WarehouseDialogs'
import WarehouseFulfillmentsSection from '@/components/warehouse/WarehouseFulfillmentsSection'
import WarehouseInventorySection from '@/components/warehouse/WarehouseInventorySection'
import WarehouseKpiCards from '@/components/warehouse/WarehouseKpiCards'
import WarehouseMovementsSection from '@/components/warehouse/WarehouseMovementsSection'
import type {
  FulfillmentFilterStatus,
  FulfillmentRow,
  InventoryRow,
  InventorySummary,
  StockFilterMode,
  StockMovementRow,
  WarehouseInfo,
  WarehouseSection
} from '@/components/warehouse/warehouseTypes'
import { useAuth } from '@/providers/AuthProvider'

export default function WarehousePage() {
  const { canManageWarehouse, refreshSession } = useAuth()
  const [section, setSection] = useState<WarehouseSection>('fulfillments')
  const [warehouseInfo, setWarehouseInfo] = useState<WarehouseInfo>({
    warehouse_code: 'WH-HN-01',
    warehouse_name: 'Kho Trung tâm Hà Nội (WH-HN-01)',
    address: 'Tầng 1, Cụm Kho Vận Cầu Giấy, Quận Cầu Giấy, Hà Nội',
    phone: '024 3888 2026'
  })

  // Section 1: Phiếu đóng gói 5 kênh (phân trang & tìm kiếm BE)
  const [fulfillments, setFulfillments] = useState<FulfillmentRow[]>([])
  const [fulCounts, setFulCounts] = useState({ pending_pick: 0, picking: 0, packed_ready: 0, handed_over: 0, total: 0 })
  const [fulStatus, setFulStatus] = useState<FulfillmentFilterStatus>('all')
  const [fulChannel, setFulChannel] = useState('all')
  const [fulSearch, setFulSearch] = useState('')
  const [debouncedFulSearch, setDebouncedFulSearch] = useState('')
  const [fulPage, setFulPage] = useState(1)
  const [fulLimit, setFulLimit] = useState(10)
  const [fulTotal, setFulTotal] = useState(0)
  const [fulTotalPages, setFulTotalPages] = useState(1)
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null)
  const [pushingOrderId, setPushingOrderId] = useState<number | null>(null)

  // Section 2: Tồn kho 290 SKU (phân trang & tìm kiếm BE)
  const [invRows, setInvRows] = useState<InventoryRow[]>([])
  const [invSummary, setInvSummary] = useState<InventorySummary | null>(null)
  const [invCategories, setInvCategories] = useState<string[]>([])
  const [invSearch, setInvSearch] = useState('')
  const [debouncedInvSearch, setDebouncedInvSearch] = useState('')
  const [invCategory, setInvCategory] = useState('all')
  const [stockFilter, setStockFilter] = useState<StockFilterMode>('all')
  const [invPage, setInvPage] = useState(1)
  const [invLimit, setInvLimit] = useState(20)
  const [invTotal, setInvTotal] = useState(0)
  const [invTotalPages, setInvTotalPages] = useState(1)

  // Section 3: Sổ cái kho (phân trang & tìm kiếm BE)
  const [movements, setMovements] = useState<StockMovementRow[]>([])
  const [movSearch, setMovSearch] = useState('')
  const [debouncedMovSearch, setDebouncedMovSearch] = useState('')
  const [movType, setMovType] = useState('all')
  const [movPage, setMovPage] = useState(1)
  const [movLimit, setMovLimit] = useState(20)
  const [movTotal, setMovTotal] = useState(0)
  const [movTotalPages, setMovTotalPages] = useState(1)

  // Điều phối đợt gom Cut-off
  const [batchSummary, setBatchSummary] = useState<BatchSummary | null>(null)
  const [countdownSec, setCountdownSec] = useState(0)
  const [dispatchingBatch, setDispatchingBatch] = useState(false)

  // Trạng thái chung & Dialog
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState<{ type: 'success' | 'warning'; text: string } | null>(null)

  const [stockModalItem, setStockModalItem] = useState<InventoryRow | null>(null)
  const [stockMoveType, setStockMoveType] = useState<'import' | 'adjust'>('import')
  const [stockDelta, setStockDelta] = useState('20')
  const [stockUnitPrice, setStockUnitPrice] = useState('')
  const [stockLowThresh, setStockLowThresh] = useState('5')
  const [stockNote, setStockNote] = useState('')
  const [submittingStock, setSubmittingStock] = useState(false)

  const [slipOrder, setSlipOrder] = useState<FulfillmentRow | null>(null)
  const [slipWeight, setSlipWeight] = useState('500')
  const [slipNote, setSlipNote] = useState('')
  const [savingSlip, setSavingSlip] = useState(false)
  const [slipFeedback, setSlipFeedback] = useState<{ type: 'success' | 'warning'; text: string } | null>(null)

  // Debounce 280ms cho 3 ô tìm kiếm gửi về Backend
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedFulSearch(fulSearch.trim()); setFulPage(1) }, 280)
    return () => clearTimeout(t)
  }, [fulSearch])

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedInvSearch(invSearch.trim()); setInvPage(1) }, 280)
    return () => clearTimeout(t)
  }, [invSearch])

  useEffect(() => {
    const t = setTimeout(() => { setDebouncedMovSearch(movSearch.trim()); setMovPage(1) }, 280)
    return () => clearTimeout(t)
  }, [movSearch])

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const invParams = new URLSearchParams({
        page: String(invPage),
        limit: String(invLimit)
      })
      if (invCategory !== 'all') invParams.set('category', invCategory)
      if (stockFilter !== 'all') invParams.set('stockFilter', stockFilter)
      if (debouncedInvSearch) invParams.set('q', debouncedInvSearch)

      const fulParams = new URLSearchParams({
        page: String(fulPage),
        limit: String(fulLimit)
      })
      if (fulStatus !== 'all') fulParams.set('status', fulStatus)
      if (fulChannel !== 'all') fulParams.set('channel', fulChannel)
      if (debouncedFulSearch) fulParams.set('q', debouncedFulSearch)

      const movParams = new URLSearchParams({
        page: String(movPage),
        limit: String(movLimit)
      })
      if (movType !== 'all') movParams.set('movement_type', movType)
      if (debouncedMovSearch) movParams.set('q', debouncedMovSearch)

      const [invRes, fulRes, movRes, batchRes] = await Promise.all([
        fetch(`/api/warehouse/inventory?${invParams.toString()}`),
        fetch(`/api/warehouse/fulfillments?${fulParams.toString()}`),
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
        setInvTotal(Number(invJson.total ?? 0))
        setInvTotalPages(Number(invJson.totalPages ?? 1))
        if (Array.isArray(invJson.categories)) setInvCategories(invJson.categories)
        if (invJson.summary) setInvSummary(invJson.summary)
        if (invJson.warehouse) setWarehouseInfo(invJson.warehouse)
      }
      if (fulJson?.success) {
        setFulfillments(fulJson.data || [])
        setFulTotal(Number(fulJson.total ?? 0))
        setFulTotalPages(Number(fulJson.totalPages ?? 1))
        if (fulJson.counts) setFulCounts(fulJson.counts)
      }
      if (movJson?.success) {
        setMovements(movJson.data || [])
        setMovTotal(Number(movJson.total ?? 0))
        setMovTotalPages(Number(movJson.totalPages ?? 1))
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
  }, [
    invPage, invLimit, invCategory, stockFilter, debouncedInvSearch,
    fulPage, fulLimit, fulStatus, fulChannel, debouncedFulSearch,
    movPage, movLimit, movType, debouncedMovSearch,
    refreshSession
  ])

  useEffect(() => {
    void fetchAll(false)
    const timer = setInterval(() => void fetchAll(true), 8000)
    return () => clearInterval(timer)
  }, [fetchAll])

  useEffect(() => {
    const tick = setInterval(() => setCountdownSec((p) => (p > 0 ? p - 1 : 0)), 1000)
    return () => clearInterval(tick)
  }, [])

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
          setSlipOrder((prev) =>
            prev ? { ...prev, warehouse_status: nextStatus, package_weight_gram: savedWeight, warehouse_note: savedNote } : null
          )
          setSlipFeedback({ type: 'success', text: `Đã lưu cân nặng ${savedWeight || 500}g thành công.` })
        }
        await fetchAll(true)
      } else {
        const errText = json?.error || 'Không thể cập nhật phiếu kho.'
        setToast({ type: 'warning', text: errText })
        if (slipOrder && slipOrder.order_id === row.order_id) setSlipFeedback({ type: 'warning', text: errText })
      }
    } catch {
      const errText = 'Lỗi kết nối khi cập nhật trạng thái kho.'
      setToast({ type: 'warning', text: errText })
      if (slipOrder && slipOrder.order_id === row.order_id) setSlipFeedback({ type: 'warning', text: errText })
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
      await handleAdvanceFulfillment(slipOrder, slipOrder.warehouse_status, { weight: parsedWeight, note: slipNote })
    } finally {
      setSavingSlip(false)
    }
  }

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      {/* Header Kho cố định */}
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

      {/* 4 Thẻ KPI có thể bấm để chuyển nhanh & lọc */}
      <WarehouseKpiCards
        invSummary={invSummary}
        fulCounts={fulCounts}
        activeSection={section}
        activeStockFilter={stockFilter}
        activeFulStatus={fulStatus}
        onFilterInventory={(mode) => { setSection('inventory'); setStockFilter(mode); setInvPage(1) }}
        onFilterFulfillments={(status) => { setSection('fulfillments'); setFulStatus(status); setFulPage(1) }}
      />

      {/* Thanh gom đợt Cut-off */}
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
              <span>Tồn kho SKU ({invSummary?.total_skus ?? invTotal})</span>
            </TabsTrigger>
            <TabsTrigger value="movements" className="px-3 py-1 text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Sổ cái kho ({movTotal})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {section === 'fulfillments' && (
        <WarehouseFulfillmentsSection
          loading={loading}
          fulfillments={fulfillments}
          total={fulTotal}
          page={fulPage}
          limit={fulLimit}
          totalPages={fulTotalPages}
          fulStatus={fulStatus}
          fulChannel={fulChannel}
          fulSearch={fulSearch}
          updatingOrderId={updatingOrderId}
          pushingOrderId={pushingOrderId}
          onChangeStatus={(v) => { setFulStatus(v); setFulPage(1) }}
          onChangeChannel={(v) => { setFulChannel(v); setFulPage(1) }}
          onChangeSearch={setFulSearch}
          onChangePage={setFulPage}
          onChangeLimit={(sz) => { setFulLimit(sz); setFulPage(1) }}
          onAdvance={(row, next) => void handleAdvanceFulfillment(row, next)}
          onExpressPush={(row) => void handleExpressPush(row)}
          onOpenPackingSlip={openPackingSlip}
        />
      )}

      {section === 'inventory' && (
        <WarehouseInventorySection
          loading={loading}
          categories={invCategories}
          invCategory={invCategory}
          stockFilter={stockFilter}
          invSearch={invSearch}
          total={invTotal}
          rows={invRows}
          page={invPage}
          totalPages={invTotalPages}
          limit={invLimit}
          onChangeCategory={(v) => { setInvCategory(v); setInvPage(1) }}
          onChangeStockFilter={(mode) => { setStockFilter(mode); setInvPage(1) }}
          onChangeSearch={setInvSearch}
          onChangePage={setInvPage}
          onChangeLimit={(sz) => { setInvLimit(sz); setInvPage(1) }}
          onOpenStockModal={openStockModal}
        />
      )}

      {section === 'movements' && (
        <WarehouseMovementsSection
          loading={loading}
          movements={movements}
          total={movTotal}
          page={movPage}
          limit={movLimit}
          totalPages={movTotalPages}
          movType={movType}
          movSearch={movSearch}
          onChangeType={(v) => { setMovType(v); setMovPage(1) }}
          onChangeSearch={setMovSearch}
          onChangePage={setMovPage}
          onChangeLimit={(sz) => { setMovLimit(sz); setMovPage(1) }}
        />
      )}

      <WarehouseDialogs
        warehouseInfo={warehouseInfo}
        stockModalItem={stockModalItem}
        stockMoveType={stockMoveType}
        stockDelta={stockDelta}
        stockUnitPrice={stockUnitPrice}
        stockLowThresh={stockLowThresh}
        stockNote={stockNote}
        submittingStock={submittingStock}
        onCloseStockModal={() => setStockModalItem(null)}
        onChangeStockMoveType={setStockMoveType}
        onChangeStockDelta={setStockDelta}
        onChangeStockUnitPrice={setStockUnitPrice}
        onChangeStockLowThresh={setStockLowThresh}
        onChangeStockNote={setStockNote}
        onSubmitStockAdjust={() => void handleSubmitStockAdjust()}
        slipOrder={slipOrder}
        slipWeight={slipWeight}
        slipNote={slipNote}
        savingSlip={savingSlip}
        updatingOrderId={updatingOrderId}
        slipFeedback={slipFeedback}
        onCloseSlip={() => setSlipOrder(null)}
        onChangeSlipWeight={(v) => { setSlipWeight(v); setSlipFeedback(null) }}
        onChangeSlipNote={(v) => { setSlipNote(v); setSlipFeedback(null) }}
        onSaveSlipMetadata={() => void handleSaveSlipMetadata()}
        onAdvanceFromSlip={(row, next) => void handleAdvanceFulfillment(row, next)}
      />
    </div>
  )
}

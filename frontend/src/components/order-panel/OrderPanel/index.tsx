import { useState, useEffect, useMemo, useRef } from 'react'
import {
  ClipboardList,
  Truck,
  CheckCircle2,
  AlertTriangle,
  Search,
  Pencil,
  Info,
  Loader2,
  Clock
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import type { ConversationItem } from '@/components/conversation-list/ConversationList'
import {
  SlotProgressBar,
  ConflictBanner,
  ConsultationContextPanel,
  type DraftContext,
  type DraftConflict,
  type SlotStatus
} from '../SlotContextView'
import OrderShippingForm from './OrderShippingForm'
import OrderItemsCard from './OrderItemsCard'
import OrderFooterActions from './OrderFooterActions'
import {
  VIETNAM_PROVINCES_34,
  type OrderItem,
  type OrderDetail,
  type CatalogSkuOption,
  type StockOverflowMap
} from './orderPanelTypes'
import { FULL_CATALOG_SKUS, mergeLiveCatalog } from '@/data/catalog'
import {
  loadCachedCatalog,
  saveCachedCatalog,
  loadCachedOrder,
  saveCachedOrder
} from '@/utils/realtimeCache'

export { VIETNAM_PROVINCES_34, type OrderItem, type OrderDetail, type CatalogSkuOption }

type Props = {
  customerId: number | null
  activeConversation?: ConversationItem | null
  onOrderStatusChange?: (newStatus: ConversationItem['order_status']) => void
  onCustomerSync?: (newCustomerId: number | null, newPhone?: string) => void
}

export default function OrderPanel({ customerId, activeConversation, onOrderStatusChange, onCustomerSync }: Props) {
  const [order, setOrder] = useState<OrderDetail | null>(null)
  const [draftContext, setDraftContext] = useState<DraftContext | null>(null)
  const [applyingConflict, setApplyingConflict] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [retryingSync, setRetryingSync] = useState(false)
  const [copiedTracking, setCopiedTracking] = useState(false)
  const [successToast, setSuccessToast] = useState<string | null>(null)
  const [warningToast, setWarningToast] = useState<string | null>(null)
  const [skuOptions, setSkuOptions] = useState<CatalogSkuOption[]>(() => mergeLiveCatalog(loadCachedCatalog()))

  const [shippingName, setShippingName] = useState('')
  const [shippingPhone, setShippingPhone] = useState('')
  const [shippingAddress, setShippingAddress] = useState('')
  const [shippingCity, setShippingCity] = useState('')
  const [note, setNote] = useState('')
  const [items, setItems] = useState<OrderItem[]>([])
  const [shippingFee] = useState(0)
  const [isModified, setIsModified] = useState(false)
  const isModifiedRef = useRef(false)
  const lastTargetKeyRef = useRef('')

  const markAsModified = () => {
    setIsModified(true)
    isModifiedRef.current = true
  }

  const refreshCatalog = () => {
    fetch('/api/orders/catalog')
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          const merged = mergeLiveCatalog(json.data)
          setSkuOptions(merged)
          saveCachedCatalog(merged)
        }
      })
      .catch(() => {})
  }

  useEffect(() => { refreshCatalog() }, [])

  const syncFormWithOrder = (data: OrderDetail) => {
    setOrder(data)
    setShippingName(data.shipping_name || '')
    setShippingPhone(data.shipping_phone || '')
    const rawAddr = (data.shipping_address || '').trim()
    setShippingAddress(rawAddr.toLowerCase().includes('chưa rõ') ? '' : rawAddr)
    const rawCity = (data.shipping_city || '').trim()
    setShippingCity(rawCity.toLowerCase().includes('chưa rõ') ? '' : rawCity)
    setNote(data.note || '')

    const defSku = FULL_CATALOG_SKUS.find((s) => s.sku === 'AW-HOOD-WWLH-L') || FULL_CATALOG_SKUS[0]
    setItems(
      data.items && data.items.length > 0
        ? data.items.map((it) => ({
            ...it,
            name: it.name || it.product_name || defSku.name,
            unit_price: Number(it.unit_price || it.price || defSku.price),
            quantity: it.quantity || 1
          }))
        : [{ id: 1, sku: defSku.sku, name: defSku.name, quantity: 1, unit_price: defSku.price, total_price: defSku.price }]
    )
    setIsModified(false)
    isModifiedRef.current = false
  }

  const fetchDraftOrder = async (silent = false) => {
    const channel = activeConversation?.channel || ''
    const senderId = activeConversation?.channel_conversation_id || ''
    if (!customerId && (!channel || !senderId)) {
      setOrder(null)
      setDraftContext(null)
      return
    }
    if (silent && isModifiedRef.current) return

    if (!silent && customerId) {
      const cached = loadCachedOrder(customerId, channel)
      if (cached) syncFormWithOrder(cached)
      else setLoading(true)
    }

    try {
      const params = new URLSearchParams()
      if (channel) params.set('channel', channel)
      if (senderId) params.set('sender_id', senderId)
      if (customerId) params.set('customer_id', String(customerId))

      const json = await (await fetch(`/api/orders/draft-context?${params.toString()}`)).json()
      if (json.success) {
        setDraftContext(json.draft_context || null)
        if (json.data) {
          if (customerId) saveCachedOrder(customerId, channel, json.data)
          if (!isModifiedRef.current || !silent) syncFormWithOrder(json.data)
        } else if (!silent) {
          setOrder(null)
          if (customerId) saveCachedOrder(customerId, channel, null)
        }
      }
    } catch {
      if (!silent && customerId) {
        const cached = loadCachedOrder(customerId, channel)
        if (cached) syncFormWithOrder(cached)
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    const key = `${customerId}_${activeConversation?.channel || ''}_${activeConversation?.channel_conversation_id || ''}_${activeConversation?.order_id || ''}`
    if (lastTargetKeyRef.current !== key) {
      lastTargetKeyRef.current = key
      setSuccessToast(null)
      setWarningToast(null)
      setCancelDialogOpen(false)
      setIsModified(false)
      isModifiedRef.current = false
      fetchDraftOrder(false)
    }
    const interval = setInterval(() => fetchDraftOrder(true), 3000)
    return () => clearInterval(interval)
  }, [customerId, activeConversation?.channel, activeConversation?.channel_conversation_id, activeConversation?.order_id])

  const subtotal = useMemo(() => items.reduce((s, it) => s + Number(it.unit_price) * Number(it.quantity), 0), [items])
  const totalCod = subtotal + shippingFee

  const stockAnalysis = useMemo(() => {
    const skuMap = new Map(skuOptions.map((o) => [o.sku.toUpperCase(), o]))
    const reqBySku: Record<string, number> = {}
    for (const it of items) {
      const k = (it.sku || '').toUpperCase()
      if (k) reqBySku[k] = (reqBySku[k] || 0) + Number(it.quantity || 1)
    }
    const overflowBySku: StockOverflowMap = {}
    for (const [sku, requested] of Object.entries(reqBySku)) {
      const opt = skuMap.get(sku)
      const avail = opt ? Number(opt.available_stock ?? opt.stock ?? 20) : null
      if (avail !== null && requested > avail) overflowBySku[sku] = { requested, available: avail }
    }
    return { overflowBySku, hasOverflow: Object.keys(overflowBySku).length > 0 }
  }, [items, skuOptions])

  const buildOrderPayload = () => ({
    shipping_name: shippingName,
    shipping_phone: shippingPhone,
    shipping_address: shippingAddress,
    shipping_city: shippingCity,
    note,
    total_amount: totalCod,
    sender_id: activeConversation?.channel_conversation_id || undefined,
    items: items.map((it) => ({ sku: it.sku, name: it.name, quantity: it.quantity, unit_price: it.unit_price }))
  })

  const updateQuantity = (index: number, delta: number) => {
    setItems((prev) => prev.map((it, i) => {
      if (i !== index) return it
      const newQty = Math.max(1, (it.quantity || 1) + delta)
      return { ...it, quantity: newQty, total_price: newQty * Number(it.unit_price) }
    }))
    markAsModified()
  }

  const handleSkuChange = (index: number, newSku: string) => {
    const sel = skuOptions.find((s) => s.sku === newSku)
    setItems((prev) => prev.map((it, i) => (
      i !== index ? it : sel
        ? { ...it, sku: sel.sku, name: sel.name, unit_price: sel.price, total_price: (it.quantity || 1) * sel.price }
        : { ...it, sku: newSku }
    )))
    markAsModified()
  }

  const handleAddItem = () => {
    const used = new Set(items.map((it) => it.sku))
    const next = skuOptions.find((o) => !used.has(o.sku)) || skuOptions[0]
    if (!next) return
    setItems((prev) => [...prev, { sku: next.sku, name: next.name, quantity: 1, unit_price: next.price, total_price: next.price }])
    markAsModified()
  }

  const handleRemoveItem = (index: number) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)))
    markAsModified()
  }

  const handleCopyTracking = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {})
    setCopiedTracking(true)
    setTimeout(() => setCopiedTracking(false), 1800)
  }

  const handleSaveDraft = async () => {
    if (!order || savingDraft || confirming || cancelling) return
    setSavingDraft(true); setSuccessToast(null); setWarningToast(null)
    try {
      const data = await (await fetch(`/api/orders/${order.id}/draft`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildOrderPayload())
      })).json()
      if (data.success && data.data) {
        syncFormWithOrder(data.data); setDraftContext(null)
        const nextCustId = data.customer_id ?? data.data.customer_id ?? customerId
        if (nextCustId) saveCachedOrder(nextCustId, activeConversation?.channel || '', data.data)
        refreshCatalog()
        onCustomerSync?.(nextCustId ?? null, data.data.shipping_phone || shippingPhone)
      } else setWarningToast(data.error || 'Không thể lưu đơn nháp.')
    } catch { setWarningToast('Không thể kết nối máy chủ. Vui lòng thử lại.') }
    finally { setSavingDraft(false) }
  }

  const handleConfirmOrder = async () => {
    if (!order || confirming) return
    setConfirming(true); setSuccessToast(null); setWarningToast(null); setCancelDialogOpen(false)
    const payload = buildOrderPayload()
    try {
      const data = await (await fetch(`/api/orders/${order.id}/confirm`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      })).json()
      if (data.success && data.data) {
        const updated: OrderDetail = { ...order, ...payload, ...data.data }
        setOrder(updated); setDraftContext(null); setIsModified(false); isModifiedRef.current = false
        const nextCustId = updated.customer_id ?? customerId
        if (nextCustId) saveCachedOrder(nextCustId, activeConversation?.channel || '', updated)
        setSuccessToast(
          data.vietship_synced
            ? `Đã bàn giao VietShip${updated.tracking_code ? ` • Vận đơn: ${updated.tracking_code}` : ''}`
            : `Đã chốt đơn ${updated.order_code} vào hàng chờ gom đợt (đã giữ tồn kho)`
        )
        refreshCatalog()
        onCustomerSync?.(nextCustId ?? null, shippingPhone)
        onOrderStatusChange?.(data.vietship_synced ? 'pushed_to_vietship' : 'processing')
      } else if (data.code === 'INSUFFICIENT_STOCK') {
        setWarningToast(data.error || 'Không đủ tồn kho để chốt đơn.'); refreshCatalog()
      } else if (data.already_processed) {
        setWarningToast(data.error || 'Đơn hàng này đã được chốt trước đó.'); fetchDraftOrder(false)
      } else setWarningToast(data.error || 'Không thể chốt đơn hàng.')
    } catch { setWarningToast('Không thể kết nối máy chủ. Vui lòng thử lại.') }
    finally { setConfirming(false) }
  }

  const handleCancelOrder = async () => {
    if (!order || cancelling) return
    setCancelling(true); setSuccessToast(null); setWarningToast(null)
    try {
      const data = await (await fetch(`/api/orders/${order.id}/cancel`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Khách đổi ý / nhân viên hủy đơn', sender_id: activeConversation?.channel_conversation_id || undefined })
      })).json()
      if (data.success) {
        setCancelDialogOpen(false); setIsModified(false); isModifiedRef.current = false; setOrder(null); setDraftContext(null)
        if (customerId) saveCachedOrder(customerId, activeConversation?.channel || '', null)
        refreshCatalog(); onOrderStatusChange?.(null)
      } else setWarningToast(data.error || 'Không thể hủy đơn hàng này.')
    } catch { setWarningToast('Không thể kết nối máy chủ để hủy đơn.') }
    finally { setCancelling(false) }
  }

  const handleExpressPush = async () => {
    if (!order || retryingSync) return
    setRetryingSync(true); setWarningToast(null); setSuccessToast(null)
    try {
      const data = await (await fetch(`/api/orders/${order.id}/express-push`, { method: 'POST' })).json()
      if (data.success && data.data) {
        const updated = { ...order, ...data.data }
        setOrder(updated)
        if (customerId) saveCachedOrder(customerId, activeConversation?.channel || '', updated)
        setSuccessToast(`Đẩy Hỏa tốc thành công (${data.data.tracking_code || data.data.vietship_order_id})${data.customer_notified ? ' • Đã xếp hàng đợi nhắn mã vận đơn khách' : ''}`)
        refreshCatalog(); onOrderStatusChange?.('pushed_to_vietship')
      } else setWarningToast(`Chưa đẩy Hỏa tốc được: ${data.vietship_error || data.error || 'vui lòng thử lại sau.'}`)
    } catch { setWarningToast('Không thể kết nối máy chủ để đẩy Hỏa tốc.') }
    finally { setRetryingSync(false) }
  }

  const handleResolveConflict = async (conflict: DraftConflict, dismissOnly: boolean) => {
    if (!order || applyingConflict) return
    setApplyingConflict(conflict.field); setWarningToast(null)
    try {
      const json = await (await fetch(`/api/orders/${order.id}/apply-conflict`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          field: conflict.field, value: conflict.incoming, city: conflict.incoming_city || undefined,
          channel: activeConversation?.channel || order.source_channel,
          sender_id: activeConversation?.channel_conversation_id, dismiss_only: dismissOnly
        })
      })).json()
      if (json.success) {
        if (json.draft_context !== undefined) setDraftContext(json.draft_context)
        if (!dismissOnly && json.data) {
          syncFormWithOrder(json.data)
          if (conflict.field === 'phone') {
            onCustomerSync?.(json.customer_id ?? customerId, conflict.incoming)
            setSuccessToast(json.merged ? `Đã cập nhật SĐT ${conflict.incoming} và gộp hồ sơ khách hàng` : `Đã cập nhật SĐT sang ${conflict.incoming}`)
          } else setSuccessToast(`Đã cập nhật địa chỉ mới: ${conflict.incoming}`)
        }
      } else setWarningToast(json.error || 'Không thể áp dụng thay đổi.')
    } catch { setWarningToast('Không thể kết nối máy chủ để áp dụng thay đổi.') }
    finally { setApplyingConflict(null) }
  }

  const hasPendingConsultation = Boolean(
    draftContext && (draftContext.items?.length || draftContext.shipping_address || draftContext.pending_size || draftContext.pending_qty || draftContext.inquired_items?.length)
  )
  if (!order && hasPendingConsultation && draftContext) {
    return <ConsultationContextPanel ctx={draftContext} customerName={activeConversation?.customer_name} />
  }
  if (!customerId) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-card text-zinc-400 p-6 text-center">
        <div className="w-11 h-11 rounded-xl bg-[#17191D] border border-white/[0.08] flex items-center justify-center mb-3">
          <ClipboardList className="w-5 h-5 text-zinc-500" strokeWidth={1.5} />
        </div>
        <h3 className="text-sm font-medium text-zinc-200 mb-1">Chưa có thông tin đơn hàng</h3>
        <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
          Khách hàng <span className="text-zinc-100 font-medium">{activeConversation?.customer_name || 'này'}</span> chưa để lại Số điện thoại.
        </p>
        <div className="mt-4 p-3 rounded-lg bg-[#17191D] border border-white/[0.08] text-zinc-400 text-[11px] text-left flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-[#38C6DF] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>Nhắn tin hỏi số điện thoại khách ở khung chat. Khi khách gửi SĐT, hệ thống sẽ tự động điền thông tin và tạo đơn nháp tại đây.</span>
        </div>
      </div>
    )
  }
  if (loading) {
    return (
      <div className="p-3.5 space-y-3 bg-card h-full">
        <div className="flex items-center justify-between"><Skeleton className="h-4 w-32" /><Skeleton className="h-5 w-20" /></div>
        <Separator /><Skeleton className="h-44 w-full rounded-lg" /><Skeleton className="h-36 w-full rounded-lg" />
      </div>
    )
  }
  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-card text-zinc-500 p-6 text-center gap-2.5">
        <div className="w-10 h-10 rounded-xl bg-[#17191D] border border-white/[0.08] flex items-center justify-center">
          <Search className="w-4 h-4 text-zinc-500" strokeWidth={1.5} />
        </div>
        <p className="text-xs">Không tìm thấy đơn nháp nào cho khách hàng này.</p>
      </div>
    )
  }

  const isDraft = order.status === 'draft'
  const isProcessing = order.status === 'processing'
  const isDispatching = order.status === 'dispatching'
  const isPushedVietship = ['pushed_to_vietship', 'packed', 'shipping', 'delivered'].includes(order.status)

  const draftSlots: SlotStatus = {
    phone: shippingPhone.trim().length >= 9,
    address: Boolean(shippingAddress.trim()) && !shippingAddress.toLowerCase().includes('chưa rõ'),
    product: items.length > 0 && !items.every((it) => (it.name || '').includes('Gợi ý mặc định')),
    size: items.length > 0 && !items.some((it) => (it.name || '').includes('Chưa chọn size') || (it.name || '').includes('Gợi ý mặc định')) && !(draftContext?.items || []).some((it) => !it.size),
    completed: 0, total: 4
  }
  draftSlots.completed = [draftSlots.phone, draftSlots.address, draftSlots.product, draftSlots.size].filter(Boolean).length

  return (
    <div className="flex flex-col h-full bg-card text-foreground overflow-y-auto">
      <div className="px-3.5 py-3 border-b border-white/[0.08] bg-card sticky top-0 z-10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={1.75} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">PHIẾU ĐƠN HÀNG</h2>
                {isModified && (
                  <Badge variant="teal" className="font-sans px-1.5 py-0 text-[10px]">
                    <Pencil className="w-2.5 h-2.5" strokeWidth={2} />Đang sửa
                  </Badge>
                )}
              </div>
              <p className="font-mono text-[10.5px] text-zinc-500 truncate mt-0.5">{order.order_code}</p>
            </div>
          </div>

          {isDraft ? (
            <Badge variant="amber" className="uppercase tracking-wider shrink-0"><Clock className="w-3 h-3" strokeWidth={2} />ĐƠN NHÁP</Badge>
          ) : isPushedVietship ? (
            <Badge variant="emerald" className="uppercase tracking-wider shrink-0"><Truck className="w-3 h-3" strokeWidth={1.75} />VIETSHIP</Badge>
          ) : isProcessing ? (
            <Badge variant="teal" className="uppercase tracking-wider shrink-0"><Clock className="w-3 h-3" strokeWidth={1.75} />CHỜ GOM ĐỢT</Badge>
          ) : isDispatching ? (
            <Badge variant="teal" className="uppercase tracking-wider shrink-0"><Loader2 className="w-3 h-3 animate-spin" strokeWidth={2} />ĐANG ĐẨY ĐỢT</Badge>
          ) : (
            <Badge variant="secondary" className="uppercase shrink-0">{order.status}</Badge>
          )}
        </div>
      </div>

      {isDraft && <SlotProgressBar slots={draftSlots} />}
      {isDraft && draftContext?.conflicts && draftContext.conflicts.length > 0 && (
        <ConflictBanner
          conflicts={draftContext.conflicts}
          applyingField={applyingConflict}
          onApply={(c) => handleResolveConflict(c, false)}
          onDismiss={(c) => handleResolveConflict(c, true)}
        />
      )}
      {successToast && (
        <div className="mx-3 mt-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} /><span>{successToast}</span>
        </div>
      )}
      {warningToast && (
        <div className="mx-3 mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} /><span>{warningToast}</span>
        </div>
      )}

      <div className="p-3 space-y-3 flex-1">
        <OrderShippingForm
          isDraft={isDraft}
          sourceChannel={order.source_channel || activeConversation?.channel}
          vietshipOrderId={order.vietship_order_id}
          trackingCode={order.tracking_code}
          copiedTracking={copiedTracking}
          onCopyTracking={handleCopyTracking}
          shippingName={shippingName}
          shippingPhone={shippingPhone}
          shippingAddress={shippingAddress}
          shippingCity={shippingCity}
          onChangeName={(v) => { setShippingName(v); markAsModified() }}
          onChangePhone={(v) => { setShippingPhone(v); markAsModified() }}
          onChangeAddress={(v) => { setShippingAddress(v); markAsModified() }}
          onChangeCity={(v) => { setShippingCity(v); markAsModified() }}
        />

        <OrderItemsCard
          isDraft={isDraft}
          isModified={isModified}
          items={items}
          skuOptions={skuOptions}
          overflowBySku={stockAnalysis.overflowBySku}
          note={note}
          subtotal={subtotal}
          shippingFee={shippingFee}
          totalCod={totalCod}
          onAddItem={handleAddItem}
          onRemoveItem={handleRemoveItem}
          onSkuChange={handleSkuChange}
          onUpdateQty={updateQuantity}
          onChangeNote={(v) => { setNote(v); markAsModified() }}
          onRefreshCatalog={refreshCatalog}
        />
      </div>

      <OrderFooterActions
        order={order}
        shippingName={shippingName}
        totalCod={totalCod}
        isDraft={isDraft}
        isProcessing={isProcessing}
        isDispatching={isDispatching}
        isPushedVietship={isPushedVietship}
        isModified={isModified}
        hasStockOverflow={stockAnalysis.hasOverflow}
        savingDraft={savingDraft}
        confirming={confirming}
        cancelling={cancelling}
        retryingSync={retryingSync}
        cancelDialogOpen={cancelDialogOpen}
        onSetCancelDialogOpen={setCancelDialogOpen}
        onSaveDraft={handleSaveDraft}
        onConfirmOrder={handleConfirmOrder}
        onCancelOrder={handleCancelOrder}
        onExpressPush={handleExpressPush}
      />
    </div>
  )
}

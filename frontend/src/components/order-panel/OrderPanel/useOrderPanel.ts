import { useEffect, useMemo, useRef, useState } from 'react'
import type { ConversationItem } from '@/components/conversation-list/ConversationList'
import type { DraftConflict, DraftContext } from '../SlotContextView'
import type { CatalogSkuOption, OrderDetail, OrderItem, StockOverflowMap } from './orderPanelTypes'
import { FULL_CATALOG_SKUS, mergeLiveCatalog } from '@/data/catalog'
import {
  loadCachedCatalog,
  loadCachedOrder,
  saveCachedCatalog,
  saveCachedOrder
} from '@/utils/realtimeCache'

export type UseOrderPanelArgs = {
  customerId: number | null
  activeConversation?: ConversationItem | null
  onOrderStatusChange?: (newStatus: ConversationItem['order_status']) => void
  onCustomerSync?: (newCustomerId: number | null, newPhone?: string) => void
}

export function useOrderPanel({
  customerId,
  activeConversation,
  onOrderStatusChange,
  onCustomerSync
}: UseOrderPanelArgs) {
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
      setOrder(null); setDraftContext(null); return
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
      setSuccessToast(null); setWarningToast(null); setCancelDialogOpen(false)
      setIsModified(false); isModifiedRef.current = false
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

  return {
    order, draftContext, applyingConflict, loading, savingDraft, confirming, cancelling,
    cancelDialogOpen, setCancelDialogOpen, retryingSync, copiedTracking, successToast, warningToast,
    skuOptions, shippingName, shippingPhone, shippingAddress, shippingCity, note, items,
    shippingFee, subtotal, totalCod, isModified, stockAnalysis,
    setShippingName: (v: string) => { setShippingName(v); markAsModified() },
    setShippingPhone: (v: string) => { setShippingPhone(v); markAsModified() },
    setShippingAddress: (v: string) => { setShippingAddress(v); markAsModified() },
    setShippingCity: (v: string) => { setShippingCity(v); markAsModified() },
    setNote: (v: string) => { setNote(v); markAsModified() },
    refreshCatalog, updateQuantity, handleSkuChange, handleAddItem, handleRemoveItem,
    handleCopyTracking, handleSaveDraft, handleConfirmOrder, handleCancelOrder,
    handleExpressPush, handleResolveConflict
  }
}

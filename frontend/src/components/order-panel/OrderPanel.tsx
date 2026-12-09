import { useState, useEffect, useMemo, useRef } from 'react'
import {
  ClipboardList,
  MapPin,
  ShoppingBag,
  Truck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Minus,
  Plus,
  Trash2,
  Search,
  Pencil,
  Info,
  Loader2,
  Copy,
  Check
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { ConversationItem } from '@/components/conversation-list/ConversationList'
import SkuCombobox from './SkuCombobox'
import { FULL_CATALOG_SKUS, mergeLiveCatalog } from '@/data/catalog'
import {
  loadCachedCatalog,
  saveCachedCatalog,
  loadCachedOrder,
  saveCachedOrder
} from '@/utils/realtimeCache'

export type OrderItem = {
  id?: number
  sku: string
  name: string
  product_name?: string
  quantity: number
  unit_price: number | string
  price?: number | string
  total_price?: number | string
}

export type OrderDetail = {
  id: number
  order_code: string
  status: 'draft' | 'processing' | 'pushed_to_vietship' | 'cancelled' | string
  total_amount: number | string
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  source_channel: string
  vietship_order_id?: string | null
  tracking_code?: string | null
  note?: string
  created_at: string
  items?: OrderItem[]
}

type Props = {
  customerId: number | null
  activeConversation?: ConversationItem | null
  onOrderStatusChange?: (newStatus: 'draft' | 'processing' | 'pushed_to_vietship' | 'cancelled' | null) => void
}

export type CatalogSkuOption = {
  sku: string
  name: string
  base_name?: string
  price: number
  category?: string
  size?: string
  stock?: number
  initial_stock?: number
  sold_qty?: number
  reserved_qty?: number
  available_stock?: number
  keywords?: string[]
}

// Danh mục 34 tỉnh/thành phố sau sáp nhập (Nghị quyết 202/2025/QH15)
export const VIETNAM_PROVINCES_34 = [
  'Hà Nội', 'Hồ Chí Minh', 'Hải Phòng', 'Đà Nẵng', 'Cần Thơ', 'Huế',
  'An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng', 'Điện Biên', 'Đắk Lắk',
  'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Tĩnh', 'Hưng Yên', 'Khánh Hòa',
  'Lai Châu', 'Lạng Sơn', 'Lào Cai', 'Lâm Đồng', 'Nghệ An', 'Ninh Bình',
  'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh',
  'Thái Nguyên', 'Thanh Hóa', 'Tuyên Quang', 'Vĩnh Long'
]

export default function OrderPanel({ customerId, activeConversation, onOrderStatusChange }: Props) {
  const [order, setOrder] = useState<OrderDetail | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [confirming, setConfirming] = useState<boolean>(false)
  const [cancelling, setCancelling] = useState<boolean>(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState<boolean>(false)
  const [retryingSync, setRetryingSync] = useState<boolean>(false)
  const [copiedTracking, setCopiedTracking] = useState<boolean>(false)
  const [successToast, setSuccessToast] = useState<string | null>(null)
  const [warningToast, setWarningToast] = useState<string | null>(null)

  const [skuOptions, setSkuOptions] = useState<CatalogSkuOption[]>(() =>
    mergeLiveCatalog(loadCachedCatalog())
  )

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
      .catch(() => {
        // Giữ nguyên đủ 290 SKU đã nạp
      })
  }

  useEffect(() => {
    refreshCatalog()
  }, [])

  const [shippingName, setShippingName] = useState<string>('')
  const [shippingPhone, setShippingPhone] = useState<string>('')
  const [shippingAddress, setShippingAddress] = useState<string>('')
  const [shippingCity, setShippingCity] = useState<string>('')
  const [note, setNote] = useState<string>('')
  const [items, setItems] = useState<OrderItem[]>([])
  const [shippingFee] = useState<number>(0)
  const [isModified, setIsModified] = useState<boolean>(false)
  const isModifiedRef = useRef<boolean>(false)
  const lastTargetKeyRef = useRef<string>('')

  const markAsModified = () => {
    setIsModified(true)
    isModifiedRef.current = true
  }

  const syncFormWithOrder = (data: OrderDetail) => {
    setOrder(data)
    setShippingName(data.shipping_name || '')
    setShippingPhone(data.shipping_phone || '')
    setShippingAddress(data.shipping_address || '')
    setShippingCity(data.shipping_city || '')
    setNote(data.note || '')

    const defaultSku = FULL_CATALOG_SKUS.find((s) => s.sku === 'AW-HOOD-WWLH-L') || FULL_CATALOG_SKUS[0]
    const orderItems: OrderItem[] =
      data.items && data.items.length > 0
        ? data.items.map((it) => ({
            ...it,
            name: it.name || it.product_name || defaultSku.name,
            unit_price: Number(it.unit_price || it.price || defaultSku.price),
            quantity: it.quantity || 1
          }))
        : [
            {
              id: 1,
              sku: defaultSku.sku,
              name: defaultSku.name,
              quantity: 1,
              unit_price: defaultSku.price,
              total_price: defaultSku.price
            }
          ]
    setItems(orderItems)
    setIsModified(false)
    isModifiedRef.current = false
  }

  const fetchDraftOrder = async (silent = false) => {
    if (!customerId) {
      setOrder(null)
      return
    }
    if (silent && isModifiedRef.current) {
      return
    }

    const channel = activeConversation?.channel || ''
    if (!silent) {
      const cached = loadCachedOrder(customerId, channel)
      if (cached) {
        syncFormWithOrder(cached)
      } else {
        setLoading(true)
      }
    }

    try {
      const channelParam = channel ? `?channel=${encodeURIComponent(channel)}` : ''
      const res = await fetch(`/api/orders/draft/${customerId}${channelParam}`)
      const json = await res.json()
      if (json.success && json.data) {
        saveCachedOrder(customerId, channel, json.data)
        if (!isModifiedRef.current || !silent) {
          syncFormWithOrder(json.data)
        }
      } else if (!silent) {
        setOrder(null)
        saveCachedOrder(customerId, channel, null)
      }
    } catch {
      if (!silent) {
        const cached = loadCachedOrder(customerId, channel)
        if (cached) syncFormWithOrder(cached)
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    const targetKey = `${customerId}_${activeConversation?.channel || ''}_${activeConversation?.order_id || ''}`
    const isNewTarget = lastTargetKeyRef.current !== targetKey

    if (isNewTarget) {
      lastTargetKeyRef.current = targetKey
      setSuccessToast(null)
      setWarningToast(null)
      setCancelDialogOpen(false)
      setIsModified(false)
      isModifiedRef.current = false
      fetchDraftOrder(false)
    }

    const interval = setInterval(() => {
      fetchDraftOrder(true)
    }, 3000)

    return () => clearInterval(interval)
  }, [customerId, activeConversation?.channel, activeConversation?.order_id])

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + Number(item.unit_price) * Number(item.quantity), 0)
  }, [items])

  const totalCod = subtotal + shippingFee

  const updateQuantity = (index: number, delta: number) => {
    setItems((prev) => {
      const next = [...prev]
      const currentQty = next[index].quantity || 1
      const newQty = Math.max(1, currentQty + delta)
      next[index] = { ...next[index], quantity: newQty, total_price: newQty * Number(next[index].unit_price) }
      return next
    })
    markAsModified()
  }

  const handleSkuChange = (index: number, newSku: string) => {
    const selected = skuOptions.find((s) => s.sku === newSku)
    setItems((prev) => {
      const next = [...prev]
      if (selected) {
        next[index] = {
          ...next[index],
          sku: selected.sku,
          name: selected.name,
          unit_price: selected.price,
          total_price: (next[index].quantity || 1) * selected.price
        }
      } else {
        next[index] = { ...next[index], sku: newSku }
      }
      return next
    })
    markAsModified()
  }

  const handleAddItem = () => {
    const usedSkus = new Set(items.map((it) => it.sku))
    const nextOption = skuOptions.find((opt) => !usedSkus.has(opt.sku)) || skuOptions[0]
    if (!nextOption) return

    setItems((prev) => [
      ...prev,
      {
        sku: nextOption.sku,
        name: nextOption.name,
        quantity: 1,
        unit_price: nextOption.price,
        total_price: nextOption.price
      }
    ])
    markAsModified()
  }

  const handleRemoveItem = (index: number) => {
    setItems((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((_, i) => i !== index)
    })
    markAsModified()
  }

  const handleCopyTracking = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {})
    setCopiedTracking(true)
    setTimeout(() => setCopiedTracking(false), 1800)
  }

  const handleConfirmOrder = async () => {
    if (!order || confirming) return
    setConfirming(true)
    setSuccessToast(null)
    setWarningToast(null)
    setCancelDialogOpen(false)

    const payload = {
      shipping_name: shippingName,
      shipping_phone: shippingPhone,
      shipping_address: shippingAddress,
      shipping_city: shippingCity,
      note: note,
      total_amount: totalCod,
      items: items.map((it) => ({
        sku: it.sku,
        name: it.name,
        quantity: it.quantity,
        unit_price: it.unit_price
      }))
    }

    try {
      const res = await fetch(`/api/orders/${order.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()

      if (data.success && data.data) {
        const updatedOrder: OrderDetail = { ...order, ...payload, ...data.data }
        setOrder(updatedOrder)
        if (customerId) saveCachedOrder(customerId, activeConversation?.channel || '', updatedOrder)
        setIsModified(false)
        isModifiedRef.current = false

        if (data.vietship_synced) {
          const trackMsg = updatedOrder.tracking_code ? ` • Vận đơn: ${updatedOrder.tracking_code}` : ''
          const notifyMsg = data.customer_notified ? ' • Đã tự nhắn báo khách' : ''
          setSuccessToast(`Chốt & đẩy VietShip thành công${trackMsg}${notifyMsg}`)
        } else {
          setSuccessToast(`Đã chốt đơn ${updatedOrder.order_code} sang PROCESSING`)
          setWarningToast(
            `VietShip (Port 8001) chưa phản hồi: ${data.vietship_error || 'vui lòng bật dịch vụ VietShip Mock và bấm Đẩy lại VietShip.'}`
          )
        }
        refreshCatalog()
        if (onOrderStatusChange) {
          onOrderStatusChange(data.vietship_synced ? 'pushed_to_vietship' : 'processing')
        }
      } else if (data.already_processed) {
        setWarningToast(data.error || 'Đơn hàng này đã được chốt trước đó.')
        fetchDraftOrder(false)
      } else {
        setWarningToast(data.error || 'Không thể chốt đơn hàng. Vui lòng thử lại.')
      }
    } catch {
      setWarningToast('Mất kết nối tới Backend BFF (Port 4000). Vui lòng kiểm tra server.')
    } finally {
      setConfirming(false)
    }
  }

  const handleCancelOrder = async () => {
    if (!order || cancelling) return
    setCancelling(true)
    setSuccessToast(null)
    setWarningToast(null)

    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Khách đổi ý / nhân viên hủy đơn nháp' })
      })
      const data = await res.json()
      if (data.success) {
        setCancelDialogOpen(false)
        setIsModified(false)
        isModifiedRef.current = false
        setOrder(null)
        if (customerId) saveCachedOrder(customerId, activeConversation?.channel || '', null)
        refreshCatalog()
        if (onOrderStatusChange) onOrderStatusChange(null)
      } else {
        setWarningToast(data.error || 'Không thể hủy đơn hàng này.')
      }
    } catch {
      setWarningToast('Không thể kết nối Backend để hủy đơn.')
    } finally {
      setCancelling(false)
    }
  }

  const handleRetryPushVietship = async () => {
    if (!order || retryingSync) return
    setRetryingSync(true)
    setWarningToast(null)
    setSuccessToast(null)
    try {
      const res = await fetch(`/api/orders/${order.id}/push-vietship`, { method: 'POST' })
      const data = await res.json()
      if (data.success && data.data) {
        const updated = { ...order, ...data.data }
        setOrder(updated)
        if (customerId) saveCachedOrder(customerId, activeConversation?.channel || '', updated)
        const notifyMsg = data.customer_notified ? ' • Đã tự nhắn mã vận đơn về máy khách' : ''
        setSuccessToast(`Đã đẩy VietShip thành công (${data.data.tracking_code || data.data.vietship_order_id})${notifyMsg}`)
        refreshCatalog()
        if (onOrderStatusChange) onOrderStatusChange('pushed_to_vietship')
      } else {
        setWarningToast(`Chưa đẩy được sang VietShip: ${data.vietship_error || data.error || 'Hãy bật dịch vụ VietShip Mock (Port 8001)'}`)
      }
    } catch {
      setWarningToast('Không kết nối được Backend để đẩy lại VietShip.')
    } finally {
      setRetryingSync(false)
    }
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
          <span>
            <strong className="text-zinc-200 font-medium">Quy tắc nghiệp vụ:</strong> Nhắn tin xin Số điện thoại ở khung chat. Khi khách gửi SĐT, Worker sẽ tự động bóc tách và sinh Đơn nháp tại đây.
          </span>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-3.5 space-y-3 bg-card h-full">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Separator />
        <Skeleton className="h-44 w-full rounded-lg" />
        <Skeleton className="h-36 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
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
  const isPushedVietship = order.status === 'pushed_to_vietship'
  const sourceChannel = order?.source_channel || activeConversation?.channel

  return (
    <div className="flex flex-col h-full bg-card text-foreground overflow-y-auto">
      {/* Header Cột 3 */}
      <div className="px-3.5 py-3 border-b border-white/[0.08] bg-card sticky top-0 z-10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={1.75} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
                  PHIẾU ĐƠN HÀNG
                </h2>
                {isModified && (
                  <Badge variant="teal" className="font-sans px-1.5 py-0 text-[10px]">
                    <Pencil className="w-2.5 h-2.5" strokeWidth={2} />
                    Đang sửa
                  </Badge>
                )}
              </div>
              <p className="font-mono text-[10.5px] text-zinc-500 truncate mt-0.5">{order.order_code}</p>
            </div>
          </div>

          {isDraft ? (
            <Badge variant="amber" className="uppercase tracking-wider shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              ĐƠN NHÁP
            </Badge>
          ) : isPushedVietship ? (
            <Badge variant="emerald" className="uppercase tracking-wider shrink-0">
              <Truck className="w-3 h-3" strokeWidth={1.75} />
              VIETSHIP
            </Badge>
          ) : isProcessing ? (
            <Badge variant="teal" className="uppercase tracking-wider shrink-0">
              <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
              PROCESSING
            </Badge>
          ) : (
            <Badge variant="secondary" className="uppercase shrink-0">
              {order.status}
            </Badge>
          )}
        </div>
      </div>

      {/* Thông báo trạng thái hành động */}
      {successToast && (
        <div className="mx-3 mt-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>{successToast}</span>
        </div>
      )}
      {warningToast && (
        <div className="mx-3 mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>{warningToast}</span>
        </div>
      )}

      {/* Khối Mã đơn VietShip & Mã vận đơn VNPOST_... kèm nút Copy */}
      {(order.vietship_order_id || order.tracking_code) && (
        <div className="mx-3 mt-3 p-3 rounded-lg bg-[#0E1916] border border-emerald-500/25 space-y-1.5 text-xs">
          <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300 uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" strokeWidth={1.75} />
              ĐỒNG BỘ VIETSHIP
            </span>
            <span className="text-emerald-200">{order.vietship_order_id}</span>
          </div>
          {order.tracking_code && (
            <div className="flex items-center justify-between pt-1.5 border-t border-emerald-500/15 gap-2">
              <span className="text-[11px] text-zinc-400">Mã vận đơn:</span>
              <div className="flex items-center gap-1">
                <span className="font-mono font-semibold text-zinc-100 bg-[#17191D] border border-white/[0.12] px-2 py-0.5 rounded text-[11px]">
                  {order.tracking_code}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleCopyTracking(order.tracking_code!)}
                      aria-label="Sao chép mã vận đơn"
                    >
                      {copiedTracking ? (
                        <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} />
                      ) : (
                        <Copy className="w-3 h-3" strokeWidth={1.75} />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{copiedTracking ? 'Đã sao chép' : 'Sao chép mã vận đơn'}</TooltipContent>
                </Tooltip>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Nội dung chi tiết phiếu & Form chỉnh sửa */}
      <div className="p-3 space-y-3 flex-1">
        {/* Khối 1: Thông tin giao hàng */}
        <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              <span>THÔNG TIN GIAO HÀNG</span>
            </div>
            <Badge variant="secondary" className="uppercase tracking-wider">
              {sourceChannel === 'zalo'
                ? 'Zalo'
                : sourceChannel === 'landing_page'
                ? 'Landing'
                : 'Facebook'}
            </Badge>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <label className="block text-[10.5px] text-zinc-400 mb-1">
                Họ tên người nhận
              </label>
              <Input
                type="text"
                value={shippingName}
                disabled={!isDraft}
                onChange={(e) => {
                  setShippingName(e.target.value)
                  markAsModified()
                }}
                placeholder="Nhập họ tên người nhận..."
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-zinc-400 mb-1">
                Số điện thoại nhận hàng
              </label>
              <Input
                type="text"
                value={shippingPhone}
                disabled={!isDraft}
                onChange={(e) => {
                  setShippingPhone(e.target.value)
                  markAsModified()
                }}
                placeholder="Nhập SĐT nhận hàng (10 số)..."
                className="font-mono font-semibold text-[#38C6DF]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-zinc-400 mb-1">
                Địa chỉ chi tiết
              </label>
              <Textarea
                rows={2}
                value={shippingAddress}
                disabled={!isDraft}
                onChange={(e) => {
                  setShippingAddress(e.target.value)
                  markAsModified()
                }}
                placeholder="Số nhà, đường, phường/xã..."
                className="resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10.5px] text-zinc-400">
                  Tỉnh / Thành phố
                </label>
                {shippingCity && shippingCity !== 'Chưa rõ' && (
                  <span className="font-mono text-[9.5px] text-emerald-400">
                    Đã nhận diện
                  </span>
                )}
              </div>
              <Select
                value={shippingCity || undefined}
                disabled={!isDraft}
                onValueChange={(val) => {
                  setShippingCity(val)
                  markAsModified()
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="-- Chọn Tỉnh / Thành phố --" />
                </SelectTrigger>
                <SelectContent>
                  {shippingCity && !VIETNAM_PROVINCES_34.includes(shippingCity) && (
                    <SelectItem value={shippingCity}>
                      {shippingCity} (Chưa chuẩn hóa)
                    </SelectItem>
                  )}
                  {VIETNAM_PROVINCES_34.map((prov) => (
                    <SelectItem key={prov} value={prov}>
                      {prov}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Khối 2: Danh sách mặt hàng & Nút (+) thêm mặt hàng ở góc phải trên */}
        <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
              <ShoppingBag className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              <span>MẶT HÀNG ({items.length})</span>
            </div>
            {isDraft && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={handleAddItem}
                    aria-label="Thêm mặt hàng mới"
                    className="font-mono text-[10px] hover:bg-primary hover:border-primary hover:text-white"
                  >
                    <Plus className="w-3 h-3" strokeWidth={2.2} />
                    <span>Thêm</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Thêm 1 dòng sản phẩm mới vào đơn</TooltipContent>
              </Tooltip>
            )}
          </div>

          <div className="space-y-2">
            {items.map((item, idx) => (
              <div
                key={`${item.id ?? 'new'}-${idx}`}
                className="p-2.5 rounded-md bg-[#14161A] border border-white/[0.08] space-y-2"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] text-zinc-400">
                      Mã SKU & Phân loại {items.length > 1 ? `#${idx + 1}` : ''}
                    </label>
                    {isDraft && items.length > 1 && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleRemoveItem(idx)}
                            aria-label={`Xóa mặt hàng ${idx + 1}`}
                            className="h-5 w-5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Xóa mặt hàng này</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                  {isDraft ? (
                    <SkuCombobox
                      value={item.sku}
                      currentName={item.name}
                      options={skuOptions}
                      onChange={(newSku) => handleSkuChange(idx, newSku)}
                      onOpen={refreshCatalog}
                    />
                  ) : (
                    <div>
                      <p className="font-mono text-[11px] text-[#38C6DF]">{item.sku}</p>
                      <p className="text-xs font-medium text-zinc-200">{item.name}</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2">
                    <span className="text-[10.5px] text-zinc-400">SL:</span>
                    {isDraft ? (
                      <div className="flex items-center border border-white/[0.10] rounded-md bg-[#0D0E11] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateQuantity(idx, -1)}
                          disabled={item.quantity <= 1}
                          className="p-1.5 text-zinc-300 hover:bg-[#1E2127] disabled:opacity-30 cursor-pointer transition-colors"
                          aria-label="Giảm số lượng"
                        >
                          <Minus className="w-3 h-3" strokeWidth={2} />
                        </button>
                        <span className="px-2.5 font-mono text-xs font-semibold text-zinc-100 min-w-[26px] text-center tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(idx, 1)}
                          className="p-1.5 text-zinc-300 hover:bg-[#1E2127] cursor-pointer transition-colors"
                          aria-label="Tăng số lượng"
                        >
                          <Plus className="w-3 h-3" strokeWidth={2} />
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono font-semibold text-zinc-200 text-xs tabular-nums">
                        x{item.quantity}
                      </span>
                    )}
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="font-mono text-xs font-semibold text-zinc-100">
                      {(Number(item.unit_price) * Number(item.quantity)).toLocaleString('vi-VN')} đ
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">
                      {Number(item.unit_price).toLocaleString('vi-VN')} đ/cái
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-[10.5px] text-zinc-400 mb-1">
              Ghi chú đơn hàng
            </label>
            <Input
              type="text"
              value={note}
              disabled={!isDraft}
              onChange={(e) => {
                setNote(e.target.value)
                markAsModified()
              }}
              placeholder="Ghi chú giao hàng..."
            />
          </div>
        </div>

        {/* Khối 3: Tổng thanh toán COD */}
        <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-1.5 text-xs">
          <div className="flex justify-between text-zinc-400">
            <span>Tiền hàng ({items.reduce((acc, it) => acc + it.quantity, 0)} món)</span>
            <span className="font-mono text-zinc-200 tabular-nums">
              {subtotal.toLocaleString('vi-VN')} đ
            </span>
          </div>
          <div className="flex justify-between text-zinc-400">
            <span>Phí vận chuyển</span>
            <span className="font-mono text-emerald-400">0 đ</span>
          </div>
          <Separator className="my-1.5" />
          <div className="flex justify-between items-baseline">
            <div>
              <span className="font-medium text-zinc-200 block">Tổng thu COD</span>
              {isModified && (
                <span className="text-[10px] text-[#38C6DF]">
                  Đã cập nhật theo thay đổi
                </span>
              )}
            </div>
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {totalCod.toLocaleString('vi-VN')} đ
            </span>
          </div>
        </div>
      </div>

      {/* Footer Cột 3 */}
      <div className="p-3 border-t border-white/[0.08] bg-card sticky bottom-0 space-y-2">
        {isDraft ? (
          <>
            <Button
              type="button"
              size="lg"
              onClick={handleConfirmOrder}
              disabled={confirming || cancelling}
              className="w-full tracking-wide"
            >
              {confirming ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                  <span>Đang chốt & đẩy VietShip...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {isModified ? 'LƯU & CHỐT ĐƠN → VIETSHIP' : 'XÁC NHẬN CHỐT ĐƠN → VIETSHIP'}
                  </span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="subtle-destructive"
              size="sm"
              onClick={() => setCancelDialogOpen(true)}
              disabled={confirming}
              className="w-full"
            >
              <XCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Hủy đơn nháp</span>
            </Button>
          </>
        ) : isPushedVietship ? (
          <div className="w-full py-2.5 px-3 rounded-lg bg-[#0E1916] border border-emerald-500/25 text-emerald-300 text-xs text-center space-y-1">
            <div className="font-medium flex items-center justify-center gap-1.5">
              <Truck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Đã đẩy VietShip ({order.tracking_code || order.order_code})</span>
            </div>
            <p className="text-[10.5px] text-zinc-400">
              Khi khách nhắn mua tiếp, hệ thống sẽ tự tạo đơn nháp mới tại đây.
            </p>
          </div>
        ) : isProcessing ? (
          <div className="space-y-2">
            <div className="w-full py-2 px-3 rounded-lg bg-[#0E8FA6]/10 border border-[#0E8FA6]/30 text-[#38C6DF] text-xs text-center space-y-0.5">
              <div className="font-medium flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Đã chốt {order.order_code} (Chưa đồng bộ VietShip)</span>
              </div>
              <p className="text-[10.5px] text-zinc-400">
                Khi khách nhắn mua tiếp, hệ thống sẽ tự tạo đơn nháp mới tại đây.
              </p>
            </div>
            <Button
              type="button"
              onClick={handleRetryPushVietship}
              disabled={retryingSync}
              className="w-full"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${retryingSync ? 'animate-spin' : ''}`} strokeWidth={1.75} />
              <span>{retryingSync ? 'Đang đẩy sang VietShip...' : 'Đẩy lại sang VietShip & Báo khách'}</span>
            </Button>
          </div>
        ) : (
          <div className="text-center text-xs text-zinc-400 py-2 font-mono">
            Trạng thái: {order.status}
          </div>
        )}
      </div>

      {/* shadcn Dialog xác nhận hủy đơn nháp */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận hủy đơn nháp</DialogTitle>
            <DialogDescription>
              Đơn hàng sẽ chuyển sang trạng thái <span className="font-mono text-red-300">cancelled</span> và không đẩy sang VietShip.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-400">Mã đơn:</span>
              <span className="font-mono text-[#38C6DF]">{order.order_code}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Khách hàng:</span>
              <span className="text-zinc-100 font-medium">{shippingName || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Tổng COD:</span>
              <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                {totalCod.toLocaleString('vi-VN')} đ
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCancelDialogOpen(false)}
              disabled={cancelling}
            >
              Quay lại
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleCancelOrder}
              disabled={cancelling}
            >
              {cancelling ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

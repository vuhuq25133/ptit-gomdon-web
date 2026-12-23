import { Package, Truck, Clock, CheckCircle2, XCircle, Loader2, Box } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export type OrderItemSummary = {
  id?: number
  sku: string
  name: string
  quantity: number
  unit_price: number
}

export type UnifiedOrder = {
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
  subtotal_amount?: string | number
  discount_amount?: string | number
  promotion_code?: string | null
  total_amount: string | number
  vietship_order_id: string | null
  tracking_code: string | null
  warehouse_status?: string | null
  warehouse_code?: string | null
  package_weight_gram?: number | null
  packed_at?: string | null
  handed_over_at?: string | null
  customer_order_count?: number
  note: string | null
  created_at: string
  updated_at: string | null
  items: OrderItemSummary[]
}

export type ChannelStat = {
  source_channel: string
  total_orders: number
  draft_orders: number
  processing_orders: number
  pushed_orders: number
  cancelled_orders: number
  gross_revenue: string | number
}

export type GoldSummary = {
  totals: {
    total_orders: number
    draft_orders: number
    processing_orders: number
    pushed_orders: number
    cancelled_orders: number
    gross_revenue: number
    total_discount?: number
    promo_orders_count?: number
    consolidated_parcels_saved?: number
  }
  unique_customers: number
  overall_conversion_pct: number
  chat_stats: { total_conversations: number; converted_conversations: number }
  vietship_sync: { total_attempts: number; success_count: number; failed_count: number; success_rate_pct: number }
  by_channel: ChannelStat[]
}

export type MergeableGroup = {
  customer_id: number
  customer_name: string
  order_codes: string[]
  channels: string[]
  shipping_address: string
  shipping_city: string
  total_amount: number
}

export type BatchSummary = {
  pending_orders: number
  estimated_parcels: number
  saved_parcels: number
  mergeable_groups: MergeableGroup[]
  different_address_warnings: Array<{ customer_id: number; customer_name: string; parcel_count: number; order_codes: string[] }>
  schedule: {
    mode: string
    cutoff_times: string[]
    demo_interval_seconds: number
    next_cutoff_iso: string
    next_cutoff_label: string
    seconds_until_cutoff: number
  }
}

export const CHANNEL_META: Record<string, { label: string; dotCls: string }> = {
  landing_page: { label: 'Web Storefront', dotCls: 'bg-emerald-400' },
  facebook: { label: 'Facebook', dotCls: 'bg-[#1877F2]' },
  zalo: { label: 'Zalo', dotCls: 'bg-[#38C6DF]' },
  shopee: { label: 'Shopee', dotCls: 'bg-orange-400' },
  tiktok: { label: 'TikTok Shop', dotCls: 'bg-rose-400' }
}

export const ALL_CHANNELS = ['landing_page', 'facebook', 'zalo', 'shopee', 'tiktok']

export function formatCountdown(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec))
  const hh = Math.floor(s / 3600)
  const mm = Math.floor((s % 3600) / 60)
  const ss = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hh > 0 ? `${pad(hh)}:${pad(mm)}:${pad(ss)}` : `${pad(mm)}:${pad(ss)}`
}

export function formatAddressDisplay(addr: string, city: string) {
  const cleanAddr = (addr || '').trim()
  const cleanCity = (city || '').trim()
  if (!cleanCity || cleanCity.toLowerCase().includes('chưa rõ')) return cleanAddr
  if (cleanAddr.toLowerCase().includes(cleanCity.toLowerCase())) return cleanAddr
  return cleanAddr ? `${cleanAddr}, ${cleanCity}` : cleanCity
}

export function renderStatusBadge(status: string) {
  switch (status) {
    case 'draft':
      return <Badge variant="amber"><Clock className="w-3 h-3" strokeWidth={1.75} />Đơn nháp</Badge>
    case 'processing':
      return <Badge variant="teal"><Clock className="w-3 h-3" strokeWidth={1.75} />Chờ gom đợt</Badge>
    case 'dispatching':
      return <Badge variant="teal"><Loader2 className="w-3 h-3 animate-spin" strokeWidth={2} />Đang đẩy đợt</Badge>
    case 'pushed_to_vietship':
      return <Badge variant="emerald"><Truck className="w-3 h-3" strokeWidth={1.75} />Đã đẩy VietShip</Badge>
    case 'packed':
      return <Badge variant="emerald"><Package className="w-3 h-3" strokeWidth={1.75} />Đã đóng gói</Badge>
    case 'shipping':
      return <Badge variant="teal"><Truck className="w-3 h-3" strokeWidth={1.75} />Đang giao hàng</Badge>
    case 'delivered':
      return <Badge variant="emerald"><CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />Đã giao</Badge>
    case 'returned':
      return <Badge variant="destructive"><XCircle className="w-3 h-3" strokeWidth={1.75} />Hoàn hàng</Badge>
    case 'cancelled':
      return <Badge variant="destructive"><XCircle className="w-3 h-3" strokeWidth={1.75} />Đã hủy</Badge>
    default:
      return <Badge variant="secondary">{status}</Badge>
  }
}

export function renderWarehouseStatusBadge(status?: string | null) {
  if (!status) return null
  switch (status) {
    case 'pending_pick':
      return (
        <Badge variant="secondary" className="text-[10px] py-0 px-1.5 text-zinc-300">
          <Box className="w-2.5 h-2.5 text-zinc-400" strokeWidth={1.75} />
          Kho: Chờ soạn
        </Badge>
      )
    case 'picking':
      return (
        <Badge variant="amber" className="text-[10px] py-0 px-1.5">
          <Box className="w-2.5 h-2.5" strokeWidth={1.75} />
          Kho: Đang soạn
        </Badge>
      )
    case 'packed_ready':
      return (
        <Badge variant="teal" className="text-[10px] py-0 px-1.5">
          <Package className="w-2.5 h-2.5" strokeWidth={1.75} />
          Kho: Đã đóng gói
        </Badge>
      )
    case 'handed_over':
      return (
        <Badge variant="emerald" className="text-[10px] py-0 px-1.5">
          <Truck className="w-2.5 h-2.5" strokeWidth={1.75} />
          Kho: Đã bàn giao
        </Badge>
      )
    default:
      return null
  }
}

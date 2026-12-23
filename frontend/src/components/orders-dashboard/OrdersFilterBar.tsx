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

type OrdersFilterBarProps = {
  channelFilter: string
  statusFilter: string
  searchBy: string
  searchQuery: string
  loading: boolean
  onChannelChange: (value: string) => void
  onStatusChange: (value: string) => void
  onSearchByChange: (value: string) => void
  onSearchQueryChange: (value: string) => void
  onClearSearch: () => void
  onRefresh: () => void
}

export default function OrdersFilterBar({
  channelFilter,
  statusFilter,
  searchBy,
  searchQuery,
  loading,
  onChannelChange,
  onStatusChange,
  onSearchByChange,
  onSearchQueryChange,
  onClearSearch,
  onRefresh
}: OrdersFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 bg-card border border-white/[0.08] rounded-xl p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-[165px]">
          <Select value={channelFilter} onValueChange={onChannelChange}>
            <SelectTrigger className="bg-background"><SelectValue placeholder="Tất cả 5 kênh" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả 5 kênh</SelectItem>
              <SelectItem value="landing_page">Web Storefront</SelectItem>
              <SelectItem value="facebook">Facebook Messenger</SelectItem>
              <SelectItem value="zalo">Zalo Chat</SelectItem>
              <SelectItem value="shopee">Shopee</SelectItem>
              <SelectItem value="tiktok">TikTok Shop</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-[180px]">
          <Select value={statusFilter} onValueChange={onStatusChange}>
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

      <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial min-w-[260px]">
        <div className="w-[138px]">
          <Select value={searchBy} onValueChange={onSearchByChange}>
            <SelectTrigger className="bg-background"><SelectValue placeholder="Tìm theo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tìm tất cả</SelectItem>
              <SelectItem value="date">Ngày / Giờ</SelectItem>
              <SelectItem value="order_code">Mã đơn</SelectItem>
              <SelectItem value="customer">Khách / SĐT</SelectItem>
              <SelectItem value="sku">SKU / Sản phẩm</SelectItem>
              <SelectItem value="tracking">Mã vận đơn</SelectItem>
              <SelectItem value="total">Tổng tiền COD</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="relative flex-1 sm:w-64 flex items-center">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Tìm ngày giờ (12/12, 17:49), mã, SĐT, SKU..."
            className="bg-background pl-8 pr-7"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              className="absolute right-2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              aria-label="Xóa từ khóa"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
        <Button type="button" variant="secondary" onClick={onRefresh} title="Tải lại bảng đơn hàng">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38C6DF]' : ''}`} strokeWidth={1.75} />
          <span>Làm mới</span>
        </Button>
      </div>
    </div>
  )
}

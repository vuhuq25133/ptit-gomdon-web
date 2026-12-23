import { Box, CheckCircle2, Loader2, Package, Printer, Search, X, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TablePagination from '@/components/ui/TablePagination'
import {
  CHANNEL_META,
  formatAddressDisplay,
  renderStatusBadge,
  renderWarehouseStatusBadge
} from '@/components/orders-dashboard/orderDashboardShared'
import {
  cleanOrderNoteForDisplay,
  isExpressRequestedNote,
  type FulfillmentFilterStatus,
  type FulfillmentRow
} from './warehouseTypes'

type WarehouseFulfillmentsSectionProps = {
  loading: boolean
  fulfillments: FulfillmentRow[]
  total: number
  page: number
  limit: number
  totalPages: number
  fulStatus: FulfillmentFilterStatus
  fulChannel: string
  fulSearch: string
  updatingOrderId: number | null
  pushingOrderId: number | null
  onChangeStatus: (val: FulfillmentFilterStatus) => void
  onChangeChannel: (val: string) => void
  onChangeSearch: (val: string) => void
  onChangePage: (nextPage: number) => void
  onChangeLimit: (nextLimit: number) => void
  onAdvance: (row: FulfillmentRow, nextStatus: FulfillmentRow['warehouse_status']) => void
  onExpressPush: (row: FulfillmentRow) => void
  onOpenPackingSlip: (row: FulfillmentRow) => void
}

export default function WarehouseFulfillmentsSection({
  loading,
  fulfillments,
  total,
  page,
  limit,
  totalPages,
  fulStatus,
  fulChannel,
  fulSearch,
  updatingOrderId,
  pushingOrderId,
  onChangeStatus,
  onChangeChannel,
  onChangeSearch,
  onChangePage,
  onChangeLimit,
  onAdvance,
  onExpressPush,
  onOpenPackingSlip
}: WarehouseFulfillmentsSectionProps) {
  return (
    <Card className="no-print flex-1 flex flex-col overflow-hidden min-h-[340px]">
      <div className="p-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[185px]">
            <Select value={fulStatus} onValueChange={(v) => onChangeStatus(v as FulfillmentFilterStatus)}>
              <SelectTrigger className="bg-background"><SelectValue placeholder="Trạng thái kho" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái kho</SelectItem>
                <SelectItem value="open">Chờ soạn &amp; Đang soạn</SelectItem>
                <SelectItem value="pending_pick">Chờ soạn hàng</SelectItem>
                <SelectItem value="picking">Đang soạn hàng</SelectItem>
                <SelectItem value="packed_ready">Đã đóng gói</SelectItem>
                <SelectItem value="handed_over">Đã bàn giao ĐVVC</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-[165px]">
            <Select value={fulChannel} onValueChange={onChangeChannel}>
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
        <div className="relative w-full sm:w-72 flex items-center">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
          <Input
            value={fulSearch}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Tìm mã đơn, khách, SĐT, SKU, ngày..."
            className="bg-background pl-8 pr-7"
          />
          {fulSearch && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              className="absolute right-2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              aria-label="Xóa từ khóa"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {loading && fulfillments.length === 0 ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-12 w-full rounded-lg" />)}
          </div>
        ) : fulfillments.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-500">Không có phiếu kho nào khớp bộ lọc.</div>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_rgba(255,255,255,0.08)]">
              <TableRow className="hover:bg-transparent">
                <TableHead>Đơn hàng &amp; Kênh</TableHead>
                <TableHead>Người nhận</TableHead>
                <TableHead>Danh sách soạn (SKU)</TableHead>
                <TableHead>Trạng thái đơn &amp; Kho</TableHead>
                <TableHead className="text-right">Thao tác kho</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fulfillments.map((row) => {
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
                      <p className="text-[11px] text-zinc-500 truncate">
                        {formatAddressDisplay(row.shipping_address, row.shipping_city)}
                      </p>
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
                            onClick={() => onAdvance(row, 'picking')}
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
                            onClick={() => onAdvance(row, 'packed_ready')}
                          >
                            {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Package className="w-3 h-3" />}
                            <span>Đóng gói xong</span>
                          </Button>
                        )}
                        {row.warehouse_status === 'packed_ready' && row.tracking_code && (
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => onAdvance(row, 'handed_over')}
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
                            onClick={() => onExpressPush(row)}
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
                          onClick={() => onOpenPackingSlip(row)}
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

      <TablePagination
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        currentCount={fulfillments.length}
        itemLabel="phiếu kho"
        onPageChange={onChangePage}
        onLimitChange={onChangeLimit}
      />
    </Card>
  )
}

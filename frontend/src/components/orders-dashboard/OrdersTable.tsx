import { useMemo } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TablePagination from '@/components/ui/TablePagination'
import type { UnifiedOrder } from './orderDashboardShared'
import OrdersTableRow from './OrdersTableRow'

export type OrderSortField = 'created_at' | 'order_code' | 'source_channel' | 'shipping_name' | 'total_amount' | 'status'
export type OrderSortDir = 'asc' | 'desc'

type OrdersTableProps = {
  orders: UnifiedOrder[]
  total: number
  page: number
  limit: number
  totalPages: number
  sortBy: OrderSortField
  sortDir: OrderSortDir
  loading: boolean
  copiedCode: string | null
  pushingOrderId: number | null
  canExpressPush: boolean
  onSortChange: (field: OrderSortField) => void
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextLimit: number) => void
  onSelectOrder: (order: UnifiedOrder) => void
  onCopyTracking: (code: string) => void
  onExpressPush: (orderId: number) => void
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

export default function OrdersTable({
  orders,
  total,
  page,
  limit,
  totalPages,
  sortBy,
  sortDir,
  loading,
  copiedCode,
  pushingOrderId,
  canExpressPush,
  onSortChange,
  onPageChange,
  onLimitChange,
  onSelectOrder,
  onCopyTracking,
  onExpressPush
}: OrdersTableProps) {
  const trackingCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const o of orders) {
      if (o.tracking_code) counts[o.tracking_code] = (counts[o.tracking_code] || 0) + 1
    }
    return counts
  }, [orders])

  const renderSortButton = (label: string, field: OrderSortField, alignRight = false) => {
    const active = sortBy === field
    return (
      <button
        type="button"
        onClick={() => onSortChange(field)}
        className={`inline-flex items-center gap-1 cursor-pointer transition-colors hover:text-zinc-100 ${
          active ? 'text-[#38C6DF]' : 'text-zinc-400'
        } ${alignRight ? 'ml-auto' : ''}`}
      >
        <span>{label}</span>
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="w-3 h-3 shrink-0" strokeWidth={2} />
          ) : (
            <ArrowDown className="w-3 h-3 shrink-0" strokeWidth={2} />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 shrink-0 opacity-50" strokeWidth={1.75} />
        )}
      </button>
    )
  }

  return (
    <Card className="flex-1 overflow-hidden flex flex-col min-h-[320px]">
      <div className="px-4 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
            DANH SÁCH ĐƠN HÀNG TỔNG HỢP
          </span>
          <Badge variant="secondary" className="px-1.5 py-0 text-[10px] tabular-nums">{total}</Badge>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-400 whitespace-nowrap">Số dòng/trang:</span>
            <div className="w-[92px]">
              <Select value={String(limit)} onValueChange={(v) => onLimitChange(Number(v))}>
                <SelectTrigger className="h-7 bg-background px-2 text-[11px] font-mono">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map((num) => (
                    <SelectItem key={num} value={String(num)}>{num} dòng</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <span className="hidden md:inline font-mono text-[10px] text-zinc-500">
            Bấm tiêu đề cột để sắp xếp · Tự cập nhật 5s
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {loading && orders.length === 0 ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4, 5].map((n) => <Skeleton key={n} className="h-12 w-full rounded-lg" />)}
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-xs text-zinc-500">Chưa có đơn hàng nào khớp bộ lọc hiện tại.</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{renderSortButton('Mã đơn & Thời gian', 'created_at')}</TableHead>
                <TableHead>{renderSortButton('Kênh', 'source_channel')}</TableHead>
                <TableHead>{renderSortButton('Khách hàng & Giao nhận', 'shipping_name')}</TableHead>
                <TableHead>Sản phẩm (SKU)</TableHead>
                <TableHead className="text-right">{renderSortButton('Tổng COD', 'total_amount', true)}</TableHead>
                <TableHead>{renderSortButton('Trạng thái', 'status')}</TableHead>
                <TableHead>Vận đơn VietShip</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((ord) => (
                <OrdersTableRow
                  key={ord.id}
                  order={ord}
                  mergedCount={ord.tracking_code ? trackingCounts[ord.tracking_code] || 0 : 0}
                  copiedCode={copiedCode}
                  pushingOrderId={pushingOrderId}
                  canExpressPush={canExpressPush}
                  onSelect={() => onSelectOrder(ord)}
                  onCopyTracking={onCopyTracking}
                  onExpressPush={onExpressPush}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <TablePagination
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        currentCount={orders.length}
        itemLabel="đơn hàng"
        onPageChange={onPageChange}
      />
    </Card>
  )
}

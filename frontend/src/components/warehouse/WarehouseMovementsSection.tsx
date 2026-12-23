import { ArrowDownCircle, ArrowUpCircle, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TablePagination from '@/components/ui/TablePagination'
import { MOVEMENT_LABEL, type StockMovementRow } from './warehouseTypes'

type WarehouseMovementsSectionProps = {
  loading: boolean
  movements: StockMovementRow[]
  total: number
  page: number
  limit: number
  totalPages: number
  movType: string
  movSearch: string
  onChangeType: (val: string) => void
  onChangeSearch: (val: string) => void
  onChangePage: (nextPage: number) => void
  onChangeLimit: (nextLimit: number) => void
}

export default function WarehouseMovementsSection({
  loading,
  movements,
  total,
  page,
  limit,
  totalPages,
  movType,
  movSearch,
  onChangeType,
  onChangeSearch,
  onChangePage,
  onChangeLimit
}: WarehouseMovementsSectionProps) {
  return (
    <Card className="no-print flex-1 flex flex-col overflow-hidden min-h-[340px]">
      <div className="p-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="w-[195px]">
          <Select value={movType} onValueChange={onChangeType}>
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
        <div className="relative w-full sm:w-72 flex items-center">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
          <Input
            value={movSearch}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Tìm mã SKU, đơn hàng, người thao tác, ngày..."
            className="bg-background pl-8 pr-7"
          />
          {movSearch && (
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
        {loading && movements.length === 0 ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-12 w-full rounded-lg" />)}
          </div>
        ) : movements.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-500">Chưa có bản ghi sổ cái kho nào khớp bộ lọc.</div>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_rgba(255,255,255,0.08)]">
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

      <TablePagination
        page={page}
        limit={limit}
        total={total}
        totalPages={totalPages}
        currentCount={movements.length}
        itemLabel="bản ghi"
        onPageChange={onChangePage}
        onLimitChange={onChangeLimit}
      />
    </Card>
  )
}

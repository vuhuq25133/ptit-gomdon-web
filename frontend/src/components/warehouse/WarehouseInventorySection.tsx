import { useState } from 'react'
import { AlertTriangle, ArrowUpCircle, Box, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import TablePagination from '@/components/ui/TablePagination'
import type { InventoryRow, StockFilterMode } from './warehouseTypes'

type WarehouseInventorySectionProps = {
  loading: boolean
  categories: string[]
  invCategory: string
  stockFilter: StockFilterMode
  invSearch: string
  total: number
  rows: InventoryRow[]
  page: number
  totalPages: number
  limit: number
  onChangeCategory: (val: string) => void
  onChangeStockFilter: (mode: StockFilterMode) => void
  onChangeSearch: (val: string) => void
  onChangePage: (nextPage: number) => void
  onChangeLimit: (size: number) => void
  onOpenStockModal: (item: InventoryRow) => void
}

export default function WarehouseInventorySection({
  loading,
  categories,
  invCategory,
  stockFilter,
  invSearch,
  total,
  rows,
  page,
  totalPages,
  limit,
  onChangeCategory,
  onChangeStockFilter,
  onChangeSearch,
  onChangePage,
  onChangeLimit,
  onOpenStockModal
}: WarehouseInventorySectionProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})

  return (
    <Card className="no-print flex-1 flex flex-col overflow-hidden min-h-[380px]">
      <div className="p-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[165px]">
            <Select value={invCategory} onValueChange={onChangeCategory}>
              <SelectTrigger className="bg-background"><SelectValue placeholder="Danh mục" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả danh mục</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0D0E11] border border-white/[0.08] p-0.5">
            {([
              { id: 'all', label: 'Tất cả' },
              { id: 'low_or_out', label: 'Cảnh báo thấp' },
              { id: 'low', label: 'Sắp hết' },
              { id: 'out', label: 'Hết hàng' }
            ] as Array<{ id: StockFilterMode; label: string }>).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeStockFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                  stockFilter === opt.id
                    ? 'bg-[#0E8FA6] text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {opt.id === 'low_or_out' && <AlertTriangle className="w-3 h-3" strokeWidth={1.75} />}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64 flex items-center">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
            <Input
              value={invSearch}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Tìm mã SKU, tên sản phẩm, size..."
              className="bg-background pl-8 pr-7"
            />
            {invSearch && (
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
          <span className="font-mono text-[11px] text-zinc-400 whitespace-nowrap tabular-nums">
            {total} SKU
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {loading && rows.length === 0 ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-14 w-full rounded-lg" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            Không có mã SKU nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_rgba(255,255,255,0.08)]">
              <TableRow className="hover:bg-transparent">
                <TableHead>Sản phẩm &amp; Mã SKU</TableHead>
                <TableHead>Danh mục / Size</TableHead>
                <TableHead className="text-right">Đơn giá</TableHead>
                <TableHead className="text-right">Tổng nhập</TableHead>
                <TableHead className="text-right">Đã giữ / Xuất</TableHead>
                <TableHead className="text-right">Khả dụng</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((item) => (
                <TableRow key={item.sku}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {item.image_url && !failedImages[item.sku] ? (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="w-12 h-12 rounded-md object-contain border border-white/[0.08] bg-[#14161A] p-0.5 shrink-0"
                          loading="lazy"
                          onError={() =>
                            setFailedImages((prev) => (prev[item.sku] ? prev : { ...prev, [item.sku]: true }))
                          }
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-md bg-[#14161A] border border-white/[0.08] flex items-center justify-center shrink-0">
                          <Box className="w-5 h-5 text-zinc-600" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-100 truncate max-w-[270px]">{item.product_name}</p>
                        <p className="font-mono text-[11px] text-zinc-400 mt-0.5">{item.sku}</p>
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
                    <Button type="button" size="xs" variant="secondary" onClick={() => onOpenStockModal(item)}>
                      <ArrowUpCircle className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />
                      <span>Nhập / Chỉnh</span>
                    </Button>
                  </TableCell>
                </TableRow>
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
        currentCount={rows.length}
        itemLabel="SKU"
        onPageChange={onChangePage}
        onLimitChange={onChangeLimit}
      />
    </Card>
  )
}

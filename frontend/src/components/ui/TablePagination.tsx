import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type TablePaginationProps = {
  page: number
  limit: number
  total: number
  totalPages: number
  currentCount: number
  itemLabel: string
  pageSizeOptions?: number[]
  onPageChange: (nextPage: number) => void
  onLimitChange?: (nextLimit: number) => void
}

const DEFAULT_PAGE_SIZES = [10, 20, 50, 100]

export default function TablePagination({
  page,
  limit,
  total,
  totalPages,
  currentCount,
  itemLabel,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  onPageChange,
  onLimitChange
}: TablePaginationProps) {
  const safeTotalPages = Math.max(1, totalPages)
  const safePage = Math.min(Math.max(1, page), safeTotalPages)

  const pageNumbers = useMemo(() => {
    const maxButtons = 5
    const half = Math.floor(maxButtons / 2)
    let start = Math.max(1, safePage - half)
    const end = Math.min(safeTotalPages, start + maxButtons - 1)
    start = Math.max(1, end - maxButtons + 1)
    const nums: number[] = []
    for (let i = start; i <= end; i += 1) nums.push(i)
    return nums
  }, [safePage, safeTotalPages])

  const startIdx = total === 0 ? 0 : (safePage - 1) * limit + 1
  const endIdx = Math.min(total, (safePage - 1) * limit + currentCount)

  return (
    <div className="px-4 py-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs bg-[#111215]/70">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
          Hiển thị <strong className="text-zinc-200">{startIdx}–{endIdx}</strong> /{' '}
          <strong className="text-zinc-200">{total}</strong> {itemLabel}
        </span>

        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 whitespace-nowrap">Số dòng/trang:</span>
            <div className="w-[92px]">
              <Select value={String(limit)} onValueChange={(v) => onLimitChange(Number(v))}>
                <SelectTrigger className="h-7 bg-background px-2 text-[11px] font-mono">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pageSizeOptions.map((num) => (
                    <SelectItem key={num} value={String(num)} className="font-mono text-xs">
                      {num} dòng
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="secondary"
          size="icon-xs"
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
          aria-label="Trang đầu"
          title="Trang đầu"
        >
          <ChevronsLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="icon-xs"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Trang trước"
          title="Trang trước"
        >
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Button>

        {pageNumbers.map((num) => (
          <Button
            key={num}
            type="button"
            size="xs"
            variant={num === safePage ? 'default' : 'secondary'}
            onClick={() => onPageChange(num)}
            className="min-w-[26px] px-2 font-mono tabular-nums"
          >
            {num}
          </Button>
        ))}

        <Button
          type="button"
          variant="secondary"
          size="icon-xs"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Trang sau"
          title="Trang sau"
        >
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="icon-xs"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(safeTotalPages)}
          aria-label="Trang cuối"
          title="Trang cuối"
        >
          <ChevronsRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  )
}

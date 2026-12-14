import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

type OrdersPaginationProps = {
  page: number
  limit: number
  total: number
  totalPages: number
  currentCount: number
  onPageChange: (nextPage: number) => void
}

export default function OrdersPagination({
  page,
  limit,
  total,
  totalPages,
  currentCount,
  onPageChange
}: OrdersPaginationProps) {
  const pageNumbers = useMemo(() => {
    const maxButtons = 5
    const half = Math.floor(maxButtons / 2)
    let start = Math.max(1, page - half)
    const end = Math.min(totalPages, start + maxButtons - 1)
    start = Math.max(1, end - maxButtons + 1)
    const nums: number[] = []
    for (let i = start; i <= end; i += 1) nums.push(i)
    return nums
  }, [page, totalPages])

  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1
  const endIdx = Math.min(total, (page - 1) * limit + currentCount)

  return (
    <div className="px-4 py-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs bg-[#111215]/70">
      <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
        Hiển thị <strong className="text-zinc-200">{startIdx}–{endIdx}</strong> / <strong className="text-zinc-200">{total}</strong> đơn hàng
      </span>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="secondary"
          size="icon-xs"
          disabled={page <= 1}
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
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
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
            variant={num === page ? 'default' : 'secondary'}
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
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Trang sau"
          title="Trang sau"
        >
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="icon-xs"
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          aria-label="Trang cuối"
          title="Trang cuối"
        >
          <ChevronsRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  )
}

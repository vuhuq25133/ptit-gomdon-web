import { Boxes, Clock, Truck, Loader2, AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatCountdown, type BatchSummary } from './orderDashboardShared'

type Props = {
  batchSummary: BatchSummary | null
  fallbackPendingCount: number
  countdownSec: number
  dispatchingBatch: boolean
  onDispatchBatch: () => void
}

export default function BatchControlBar({
  batchSummary,
  fallbackPendingCount,
  countdownSec,
  dispatchingBatch,
  onDispatchBatch
}: Props) {
  return (
    <div className="bg-card border border-[#0E8FA6]/30 rounded-xl p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0E8FA6]/15 border border-[#0E8FA6]/35 flex items-center justify-center shrink-0">
            <Boxes className="w-4 h-4 text-[#38C6DF]" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-100">
                ĐỢT GOM VẬN CHUYỂN (FB · ZALO)
              </span>
              <Badge variant="secondary" className="font-mono text-[10px]">
                <Clock className="w-3 h-3 text-[#38C6DF]" strokeWidth={1.75} />
                {batchSummary?.schedule?.mode === 'demo_interval'
                  ? `Tự động mỗi ${batchSummary.schedule.demo_interval_seconds}s`
                  : `Khung giờ ${(batchSummary?.schedule?.cutoff_times || ['11:30', '16:30', '21:00']).join(' · ')}`}
              </Badge>
              {batchSummary?.schedule && (
                <Badge variant="teal" className="font-mono text-[10px] tabular-nums">
                  Cắt đợt {batchSummary.schedule.next_cutoff_label} sau {formatCountdown(countdownSec)}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs text-zinc-400">
              <span>
                Đơn chờ gom:{' '}
                <strong className="font-mono text-zinc-100 tabular-nums">
                  {batchSummary?.pending_orders ?? fallbackPendingCount}
                </strong>
              </span>
              <span className="text-zinc-600">·</span>
              <span>
                Dự kiến xuất:{' '}
                <strong className="font-mono text-zinc-100 tabular-nums">
                  {batchSummary?.estimated_parcels ?? 0} kiện
                </strong>
              </span>
              {(batchSummary?.saved_parcels ?? 0) > 0 && (
                <Badge variant="emerald" className="text-[10.5px]">
                  Gộp cùng khách: tiết kiệm {batchSummary!.saved_parcels} kiện
                </Badge>
              )}
            </div>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={onDispatchBatch}
          disabled={dispatchingBatch || (batchSummary?.pending_orders ?? 0) === 0}
          className="shrink-0"
        >
          {dispatchingBatch ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
              <span>Đang gom & đẩy đợt...</span>
            </>
          ) : (
            <>
              <Truck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Gom & Đẩy đợt ngay</span>
            </>
          )}
        </Button>
      </div>

      {batchSummary && batchSummary.mergeable_groups.length > 0 && (
        <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
            Dự kiến gộp chung vận đơn:
          </span>
          {batchSummary.mergeable_groups.map((grp, idx) => (
            <span
              key={`${grp.customer_id}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-200"
            >
              <span className="font-medium">{grp.customer_name}</span>
              <span className="font-mono text-[10px] text-emerald-300">({grp.order_codes.join(' + ')})</span>
              <span className="text-[10px] text-zinc-400">→ 1 kiện ({Number(grp.total_amount).toLocaleString('vi-VN')}đ)</span>
            </span>
          ))}
        </div>
      )}

      {batchSummary && batchSummary.different_address_warnings.length > 0 && (
        <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-amber-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
          <span>
            Có {batchSummary.different_address_warnings.length} khách đặt nhiều đơn nhưng khác địa chỉ giao — hệ thống sẽ tự tách kiện riêng để tránh giao nhầm.
          </span>
        </div>
      )}
    </div>
  )
}

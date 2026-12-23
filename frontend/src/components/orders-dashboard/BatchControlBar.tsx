import { Boxes, Clock, Truck, Loader2, AlertTriangle, Lock, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatCountdown, type BatchSummary } from './orderDashboardShared'

type Props = {
  batchSummary: BatchSummary | null
  fallbackPendingCount: number
  countdownSec: number
  dispatchingBatch: boolean
  canDispatch: boolean
  onDispatchBatch: () => void
}

export default function BatchControlBar({
  batchSummary,
  fallbackPendingCount,
  countdownSec,
  dispatchingBatch,
  canDispatch,
  onDispatchBatch
}: Props) {
  const schedule = batchSummary?.schedule
  const cutoffTimes = schedule?.cutoff_times?.length ? schedule.cutoff_times : ['11:30', '16:30', '21:00']
  const nextLabel = schedule?.next_cutoff_label || cutoffTimes[0]
  const isDemoMode = schedule?.mode === 'demo_interval'

  const pendingOrders = batchSummary?.pending_orders ?? fallbackPendingCount
  const estimatedParcels = batchSummary?.estimated_parcels ?? 0
  const savedParcels = batchSummary?.saved_parcels ?? 0
  const mergeableGroups = batchSummary?.mergeable_groups ?? []
  const diffWarnings = batchSummary?.different_address_warnings ?? []

  return (
    <div className="space-y-3">
      {/* Khối 1: Điều khiển lịch cắt đợt & nút đẩy lô */}
      <div className="bg-card border border-white/[0.08] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#17191D] border border-white/[0.08] flex items-center justify-center shrink-0">
            <Boxes className="w-4 h-4 text-zinc-300" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-100 block">
              ĐỢT GOM VẬN CHUYỂN (STOREFRONT · FB · ZALO)
            </span>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Tự động gom đơn cùng khách và địa chỉ trên 3 kênh nội bộ theo khung giờ cắt đợt
            </p>
          </div>
        </div>

        {/* Cụm Giữa: Khung giờ + Đếm ngược */}
        <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] px-3 py-2 flex flex-col items-start sm:items-center gap-1.5">
          <div className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#090A0C] p-0.5">
            {isDemoMode ? (
              <span className="px-2.5 py-0.5 rounded-[5px] bg-[#0E8FA6] text-white font-mono text-[11px] font-medium">
                Tự động mỗi {schedule?.demo_interval_seconds}s
              </span>
            ) : (
              cutoffTimes.map((slot) => {
                const isNext = slot === nextLabel
                return (
                  <span
                    key={slot}
                    className={`px-2.5 py-0.5 rounded-[5px] font-mono text-[11px] font-medium tabular-nums transition-colors ${
                      isNext ? 'bg-[#0E8FA6] text-white' : 'text-zinc-400'
                    }`}
                  >
                    {slot}
                  </span>
                )
              })
            )}
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
            <Clock className="w-3 h-3 text-zinc-500 shrink-0" strokeWidth={1.75} />
            <span>
              Đợt gom diễn ra sau{' '}
              <strong className="font-mono font-semibold text-zinc-100 tabular-nums">
                {formatCountdown(countdownSec)}
              </strong>
            </span>
          </div>
        </div>

        {/* Cụm Phải: Nút đẩy đợt thủ công (khóa với vai trò staff) */}
        <Button
          type="button"
          size="sm"
          onClick={onDispatchBatch}
          disabled={!canDispatch || dispatchingBatch || pendingOrders === 0}
          title={!canDispatch ? 'Chỉ Quản lý kho hoặc Quản trị viên mới có quyền gom & đẩy đợt' : undefined}
          className="shrink-0"
        >
          {!canDispatch ? (
            <>
              <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Chỉ Kho / Admin</span>
            </>
          ) : dispatchingBatch ? (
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

      {/* Khối 2 (tách riêng bên dưới, trung tính không neon): Tóm tắt số đơn chờ gom & nhóm dự kiến gộp */}
      <div className="bg-card border border-white/[0.08] rounded-xl px-3.5 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-zinc-400">
            <Layers className="w-3.5 h-3.5 text-zinc-500 shrink-0" strokeWidth={1.75} />
            <span>
              Đơn chờ gom:{' '}
              <strong className="font-mono text-zinc-100 tabular-nums">{pendingOrders}</strong>
            </span>
            <span className="text-zinc-600">·</span>
            <span>
              Dự kiến xuất:{' '}
              <strong className="font-mono text-zinc-100 tabular-nums">{estimatedParcels} kiện</strong>
            </span>
          </div>

          {savedParcels > 0 && (
            <Badge variant="secondary" className="text-[10.5px] text-zinc-200">
              Gộp cùng khách: tiết kiệm {savedParcels} kiện
            </Badge>
          )}
        </div>

        {mergeableGroups.length > 0 && (
          <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Dự kiến gộp chung vận đơn:
            </span>
            {mergeableGroups.map((grp, idx) => (
              <span
                key={`${grp.customer_id}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#17191D] border border-white/[0.08] text-zinc-200"
              >
                <span className="font-medium text-zinc-100">{grp.customer_name}</span>
                <span className="font-mono text-[10px] text-zinc-400">
                  ({grp.order_codes.join(' + ')})
                </span>
                <span className="text-[10.5px] text-zinc-300 tabular-nums">
                  → 1 kiện · {Number(grp.total_amount).toLocaleString('vi-VN')} đ
                </span>
              </span>
            ))}
          </div>
        )}

        {diffWarnings.length > 0 && (
          <div className="pt-1.5 border-t border-white/[0.06] flex items-center gap-1.5 text-[11px] text-zinc-300">
            <AlertTriangle className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.75} />
            <span>
              Có {diffWarnings.length} khách đặt nhiều đơn nhưng khác địa chỉ giao - hệ thống sẽ tự tách kiện riêng để tránh giao nhầm.
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

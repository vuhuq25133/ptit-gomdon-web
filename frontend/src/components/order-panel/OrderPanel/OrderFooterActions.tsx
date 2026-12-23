import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Truck,
  Clock,
  Save,
  Zap,
  Loader2,
  Package,
  Lock
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { OrderDetail } from './orderPanelTypes'

type Props = {
  order: OrderDetail
  shippingName: string
  totalCod: number
  isDraft: boolean
  isProcessing: boolean
  isDispatching: boolean
  isPushedVietship: boolean
  canExpressPush: boolean
  isModified: boolean
  hasStockOverflow: boolean
  savingDraft: boolean
  confirming: boolean
  cancelling: boolean
  retryingSync: boolean
  cancelDialogOpen: boolean
  onSetCancelDialogOpen: (open: boolean) => void
  onSaveDraft: () => void
  onConfirmOrder: () => void
  onCancelOrder: () => void
  onExpressPush: () => void
}

export default function OrderFooterActions({
  order,
  shippingName,
  totalCod,
  isDraft,
  isProcessing,
  isDispatching,
  isPushedVietship,
  canExpressPush,
  isModified,
  hasStockOverflow,
  savingDraft,
  confirming,
  cancelling,
  retryingSync,
  cancelDialogOpen,
  onSetCancelDialogOpen,
  onSaveDraft,
  onConfirmOrder,
  onCancelOrder,
  onExpressPush
}: Props) {
  return (
    <>
      <div className="p-3 border-t border-white/[0.08] bg-card sticky bottom-0 space-y-2">
        {isDraft ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onSaveDraft}
                disabled={savingDraft || confirming || cancelling || !isModified}
                className="w-full"
              >
                {savingDraft ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Lưu nháp</span>
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="subtle-destructive"
                size="sm"
                onClick={() => onSetCancelDialogOpen(true)}
                disabled={savingDraft || confirming || cancelling}
                className="w-full"
              >
                <XCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Hủy đơn nháp</span>
              </Button>
            </div>

            {hasStockOverflow && (
              <div className="px-2.5 py-1.5 rounded-md bg-red-500/10 border border-red-500/30 text-red-300 text-[11px] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>Số lượng đặt vượt tồn kho khả dụng. Vui lòng giảm số lượng trước khi chốt.</span>
              </div>
            )}

            <Button
              type="button"
              size="lg"
              onClick={onConfirmOrder}
              disabled={savingDraft || confirming || cancelling || hasStockOverflow}
              className="w-full tracking-wide"
            >
              {confirming ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                  <span>Đang chốt & giữ tồn kho...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                  <span>{isModified ? 'LƯU & CHỐT → CHỜ GOM ĐỢT' : 'XÁC NHẬN CHỐT → CHỜ GOM ĐỢT'}</span>
                </>
              )}
            </Button>
          </>
        ) : isPushedVietship ? (
          <div className="w-full py-2.5 px-3 rounded-lg bg-[#0E1916] border border-emerald-500/25 text-emerald-300 text-xs text-center space-y-1">
            <div className="font-medium flex items-center justify-center gap-1.5">
              {order.status === 'delivered' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Đã giao thành công ({order.tracking_code || order.order_code})</span>
                </>
              ) : order.status === 'shipping' ? (
                <>
                  <Truck className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />
                  <span className="text-[#38C6DF]">Đang giao hàng ({order.tracking_code || order.order_code})</span>
                </>
              ) : order.status === 'packed' ? (
                <>
                  <Package className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>VietShip đã đóng gói ({order.tracking_code || order.order_code})</span>
                </>
              ) : (
                <>
                  <Truck className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Đã đẩy VietShip ({order.tracking_code || order.order_code})</span>
                </>
              )}
            </div>
            <p className="text-[10.5px] text-zinc-400">
              Khi khách nhắn mua tiếp, hệ thống sẽ tự tạo đơn nháp mới tại đây.
            </p>
          </div>
        ) : order.status === 'returned' ? (
          <div className="w-full py-2.5 px-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-300 text-xs text-center space-y-1">
            <div className="font-medium flex items-center justify-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Đơn hoàn hàng ({order.tracking_code || order.order_code})</span>
            </div>
            <p className="text-[10.5px] text-zinc-400">Tồn kho đã được tự động hoàn lại.</p>
          </div>
        ) : isProcessing ? (
          <div className="space-y-2">
            <div className="w-full py-2 px-3 rounded-lg bg-[#0E8FA6]/10 border border-[#0E8FA6]/30 text-[#38C6DF] text-xs text-center space-y-0.5">
              <div className="font-medium flex items-center justify-center gap-1.5">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Chờ gom đợt vận chuyển ({order.order_code})</span>
              </div>
              <p className="text-[10.5px] text-zinc-400">
                Đã giữ tồn kho · Tự động gộp & đẩy theo lịch cắt đợt hoặc đẩy Hỏa tốc.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="express"
                size="sm"
                onClick={onExpressPush}
                disabled={!canExpressPush || retryingSync || cancelling}
                title={canExpressPush ? 'Đẩy Hỏa tốc ngay sang VietShip' : 'Chỉ Quản lý kho hoặc Quản trị viên mới có quyền đẩy Hỏa tốc'}
                className="w-full"
              >
                {!canExpressPush ? (
                  <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                ) : retryingSync ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                ) : (
                  <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span>{retryingSync ? 'Đang đẩy...' : 'Đẩy Hỏa tốc'}</span>
              </Button>
              <Button
                type="button"
                variant="subtle-destructive"
                size="sm"
                onClick={() => onSetCancelDialogOpen(true)}
                disabled={retryingSync || cancelling}
                className="w-full"
              >
                <XCircle className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Hủy đơn</span>
              </Button>
            </div>
          </div>
        ) : isDispatching ? (
          <div className="w-full py-2.5 px-3 rounded-lg bg-[#0E8FA6]/10 border border-[#0E8FA6]/30 text-[#38C6DF] text-xs text-center flex items-center justify-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
            <span>Đang bàn giao đợt vận chuyển sang VietShip...</span>
          </div>
        ) : (
          <div className="text-center text-xs text-zinc-400 py-2 font-mono">Trạng thái: {order.status}</div>
        )}
      </div>

      <Dialog open={cancelDialogOpen} onOpenChange={onSetCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isProcessing ? 'Xác nhận hủy đơn chờ gom đợt' : 'Xác nhận hủy đơn nháp'}</DialogTitle>
            <DialogDescription>
              {isProcessing
                ? 'Đơn chưa bàn giao VietShip nên sẽ được hủy nội bộ và tự động nhả lại tồn kho.'
                : 'Đơn hàng sẽ được hủy và không gửi sang VietShip.'}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-400">Mã đơn:</span>
              <span className="font-mono text-[#38C6DF]">{order.order_code}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Khách hàng:</span>
              <span className="text-zinc-100 font-medium">{shippingName || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Tổng COD:</span>
              <span className="font-mono font-semibold text-zinc-100 tabular-nums">{totalCod.toLocaleString('vi-VN')} đ</span>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onSetCancelDialogOpen(false)} disabled={cancelling}>
              Quay lại
            </Button>
            <Button type="button" variant="destructive" onClick={onCancelOrder} disabled={cancelling}>
              {cancelling ? 'Đang hủy...' : 'Xác nhận hủy đơn'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

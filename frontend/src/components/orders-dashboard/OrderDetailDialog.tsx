import { MapPin, Copy, Check, Zap, Loader2, Lock, Tag, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  CHANNEL_META,
  formatAddressDisplay,
  renderStatusBadge,
  renderWarehouseStatusBadge,
  type UnifiedOrder
} from './orderDashboardShared'

type Props = {
  order: UnifiedOrder | null
  copiedCode: string | null
  pushingOrderId: number | null
  canExpressPush: boolean
  onClose: () => void
  onCopy: (code: string) => void
  onExpressPush: (orderId: number) => void
}

export default function OrderDetailDialog({
  order,
  copiedCode,
  pushingOrderId,
  canExpressPush,
  onClose,
  onCopy,
  onExpressPush
}: Props) {
  const discountAmt = Number(order?.discount_amount || 0)
  const subtotalAmt = Number(order?.subtotal_amount || order?.total_amount || 0)

  return (
    <Dialog open={!!order} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-lg">
        {order && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2 flex-wrap pr-6">
                <DialogTitle className="font-mono text-sm text-[#38C6DF]">{order.order_code}</DialogTitle>
                {renderStatusBadge(order.status)}
                {order.status !== 'cancelled' && renderWarehouseStatusBadge(order.warehouse_status)}
              </div>
              <DialogDescription>
                Tạo lúc {new Date(order.created_at).toLocaleString('vi-VN')} · Kênh{' '}
                <span className="text-zinc-200 font-medium">
                  {CHANNEL_META[order.source_channel]?.label || order.source_channel}
                </span>
                {order.warehouse_code && (
                  <>
                    {' '}· Kho <span className="font-mono text-zinc-300">{order.warehouse_code}</span>
                  </>
                )}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                    <MapPin className="w-3 h-3 text-zinc-500" strokeWidth={1.75} />
                    <span>GIAO NHẬN</span>
                  </div>
                  {Number(order.customer_order_count || 0) > 1 && (
                    <Badge variant="teal" className="text-[10px] px-1.5 py-0">
                      <Users className="w-2.5 h-2.5" strokeWidth={1.75} />
                      Khách quen · {order.customer_order_count} đơn
                    </Badge>
                  )}
                </div>
                <p className="font-medium text-zinc-100">
                  {order.shipping_name} · <span className="font-mono text-[#38C6DF]">{order.shipping_phone}</span>
                </p>
                <p className="text-zinc-400 leading-relaxed">
                  {formatAddressDisplay(order.shipping_address, order.shipping_city)}
                </p>
                {order.note && (
                  <p className="text-[11px] text-zinc-500 pt-1 border-t border-white/[0.06]">Ghi chú: {order.note}</p>
                )}
              </div>

              <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-400">
                  SẢN PHẨM ({order.items?.length || 0})
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {(order.items || []).map((it, idx) => (
                    <div key={it.id || idx} className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-[#38C6DF]">{it.sku}</span>
                        <p className="text-zinc-300 truncate">{it.name}</p>
                      </div>
                      <div className="text-right font-mono shrink-0 tabular-nums">
                        <span className="text-zinc-200">×{it.quantity}</span>
                        <p className="text-[10.5px] text-zinc-400">
                          {(Number(it.unit_price) * Number(it.quantity)).toLocaleString('vi-VN')} đ
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <Separator />
                {discountAmt > 0 && (
                  <div className="space-y-1 text-[11.5px]">
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>Tạm tính</span>
                      <span className="font-mono tabular-nums">{subtotalAmt.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="flex items-center justify-between text-emerald-400">
                      <span className="inline-flex items-center gap-1">
                        <Tag className="w-3 h-3" strokeWidth={1.75} />
                        <span>Khuyến mãi {order.promotion_code ? `(${order.promotion_code})` : ''}</span>
                      </span>
                      <span className="font-mono tabular-nums">-{discountAmt.toLocaleString('vi-VN')} đ</span>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between font-medium">
                  <span className="text-zinc-400">Tổng COD</span>
                  <span className="font-mono text-sm font-bold text-white tabular-nums">
                    {Number(order.total_amount || 0).toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>

              {order.tracking_code && (
                <div className="rounded-lg bg-[#0E1916] border border-emerald-500/25 p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-emerald-300">Vận đơn VietShip</p>
                    <p className="font-mono text-xs font-semibold text-zinc-100 mt-0.5">
                      {order.tracking_code}{order.vietship_order_id ? ` (${order.vietship_order_id})` : ''}
                    </p>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={() => onCopy(order.tracking_code!)}>
                    {copiedCode === order.tracking_code ? (
                      <><Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2} /><span>Đã chép</span></>
                    ) : (
                      <><Copy className="w-3.5 h-3.5" strokeWidth={1.75} /><span>Sao chép</span></>
                    )}
                  </Button>
                </div>
              )}
            </div>

            <DialogFooter>
              {order.status === 'processing' && !order.tracking_code && (
                <Button
                  type="button"
                  variant="express"
                  onClick={() => onExpressPush(order.id)}
                  disabled={!canExpressPush || pushingOrderId === order.id}
                  title={canExpressPush ? 'Đẩy Hỏa tốc ngay sang VietShip' : 'Chỉ Quản lý kho hoặc Quản trị viên mới có quyền đẩy Hỏa tốc'}
                >
                  {!canExpressPush ? (
                    <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  ) : pushingOrderId === order.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                  ) : (
                    <Zap className="w-3.5 h-3.5" strokeWidth={1.75} />
                  )}
                  <span>{pushingOrderId === order.id ? 'Đang đẩy...' : 'Đẩy Hỏa tốc ngay'}</span>
                </Button>
              )}
              <Button type="button" variant="secondary" onClick={onClose}>Đóng</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

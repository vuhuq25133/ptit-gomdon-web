import { useMemo } from 'react'
import { Check, Copy, Loader2, Lock, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import {
  CHANNEL_META,
  formatAddressDisplay,
  renderStatusBadge,
  type UnifiedOrder
} from './orderDashboardShared'

type OrdersTableProps = {
  orders: UnifiedOrder[]
  loading: boolean
  copiedCode: string | null
  pushingOrderId: number | null
  canExpressPush: boolean
  onSelectOrder: (order: UnifiedOrder) => void
  onCopyTracking: (code: string) => void
  onExpressPush: (orderId: number) => void
}

export default function OrdersTable({
  orders,
  loading,
  copiedCode,
  pushingOrderId,
  canExpressPush,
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

  return (
    <Card className="flex-1 overflow-hidden flex flex-col min-h-[320px]">
      <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
            DANH SÁCH ĐƠN HÀNG TỔNG HỢP
          </span>
          <Badge variant="secondary" className="px-1.5 py-0 text-[10px] tabular-nums">{orders.length}</Badge>
        </div>
        <span className="font-mono text-[10px] text-zinc-500">Chọn dòng để xem chi tiết · Tự cập nhật 5s</span>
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
                <TableHead>Mã đơn & Thời gian</TableHead>
                <TableHead>Kênh</TableHead>
                <TableHead>Khách hàng & Giao nhận</TableHead>
                <TableHead>Sản phẩm (SKU)</TableHead>
                <TableHead className="text-right">Tổng COD</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Vận đơn VietShip</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((ord) => {
                const chMeta = CHANNEL_META[ord.source_channel] || { label: ord.source_channel, dotCls: 'bg-zinc-400' }
                return (
                  <TableRow key={ord.id} onClick={() => onSelectOrder(ord)} className="cursor-pointer">
                    <TableCell className="whitespace-nowrap">
                      <p className="font-mono font-medium text-[#38C6DF] text-[11px]">{ord.order_code}</p>
                      <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                        {new Date(ord.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant="secondary" className="font-sans text-[10.5px]">
                        <span className={`w-1.5 h-1.5 rounded-full ${chMeta.dotCls}`} />{chMeta.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[240px]">
                      <p className="font-medium text-zinc-100 truncate">{ord.shipping_name}</p>
                      <p className="font-mono text-[11px] text-zinc-300 mt-0.5">{ord.shipping_phone}</p>
                      <p className="text-[11px] text-zinc-500 truncate mt-0.5" title={formatAddressDisplay(ord.shipping_address, ord.shipping_city)}>
                        {formatAddressDisplay(ord.shipping_address, ord.shipping_city)}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-[250px]">
                      <div className="space-y-1">
                        {(ord.items || []).map((it, i) => (
                          <div key={it.id || i} className="text-[11px] leading-snug">
                            <span className="font-mono text-zinc-200 font-medium">{it.sku}</span>
                            <span className="font-mono text-[#38C6DF] font-semibold ml-1.5">×{it.quantity}</span>
                            <p className="text-[10.5px] text-zinc-500 truncate">{it.name}</p>
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap font-mono font-semibold text-zinc-100 tabular-nums">
                      {Number(ord.total_amount || 0).toLocaleString('vi-VN')} đ
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{renderStatusBadge(ord.status)}</TableCell>
                    <TableCell className="whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {ord.tracking_code ? (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1">
                            <Badge variant="emerald" className="text-[11px] font-semibold">{ord.tracking_code}</Badge>
                            <Button type="button" variant="ghost" size="icon-xs" onClick={() => onCopyTracking(ord.tracking_code!)} aria-label="Sao chép mã vận đơn">
                              {copiedCode === ord.tracking_code ? <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} /> : <Copy className="w-3 h-3" strokeWidth={1.75} />}
                            </Button>
                          </div>
                          {ord.vietship_order_id && (
                            <p className="text-[10px] font-mono text-zinc-500 flex items-center gap-1.5">
                              <span>VietShip: {ord.vietship_order_id}</span>
                              {(trackingCounts[ord.tracking_code] || 0) > 1 && (
                                <Badge variant="teal" className="px-1.5 py-0 text-[9.5px]">Gộp {trackingCounts[ord.tracking_code]} đơn</Badge>
                              )}
                            </p>
                          )}
                        </div>
                      ) : ord.status === 'processing' ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="express"
                          onClick={() => onExpressPush(ord.id)}
                          disabled={!canExpressPush || pushingOrderId === ord.id}
                          title={canExpressPush ? 'Đẩy Hỏa tốc ngay sang VietShip' : 'Chỉ Quản trị viên (admin) mới có quyền đẩy Hỏa tốc'}
                        >
                          {!canExpressPush ? (
                            <Lock className="w-3 h-3" strokeWidth={1.75} />
                          ) : pushingOrderId === ord.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" strokeWidth={2} />
                          ) : (
                            <Zap className="w-3 h-3" strokeWidth={1.75} />
                          )}
                          <span>{pushingOrderId === ord.id ? 'Đang đẩy...' : 'Đẩy hỏa tốc'}</span>
                        </Button>
                      ) : (
                        <span className="font-mono text-[11px] text-zinc-600">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  )
}

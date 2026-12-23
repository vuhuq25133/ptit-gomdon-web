import { Check, Copy, Loader2, Lock, Tag, Users, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TableCell, TableRow } from '@/components/ui/table'
import {
  CHANNEL_META,
  formatAddressDisplay,
  renderStatusBadge,
  renderWarehouseStatusBadge,
  type UnifiedOrder
} from './orderDashboardShared'

type OrdersTableRowProps = {
  order: UnifiedOrder
  mergedCount: number
  copiedCode: string | null
  pushingOrderId: number | null
  canExpressPush: boolean
  onSelect: () => void
  onCopyTracking: (code: string) => void
  onExpressPush: (orderId: number) => void
}

export default function OrdersTableRow({
  order: ord,
  mergedCount,
  copiedCode,
  pushingOrderId,
  canExpressPush,
  onSelect,
  onCopyTracking,
  onExpressPush
}: OrdersTableRowProps) {
  const chMeta = CHANNEL_META[ord.source_channel] || { label: ord.source_channel, dotCls: 'bg-zinc-400' }
  const discountAmt = Number(ord.discount_amount || 0)
  const customerOrderCount = Number(ord.customer_order_count || 0)

  return (
    <TableRow onClick={onSelect} className="cursor-pointer">
      <TableCell className="whitespace-nowrap">
        <p className="font-mono font-medium text-[#38C6DF] text-[11px]">{ord.order_code}</p>
        <p className="font-mono text-[10px] text-zinc-500 mt-0.5 tabular-nums">
          {new Date(ord.created_at).toLocaleString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })}
        </p>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <Badge variant="secondary" className="font-sans text-[10.5px]">
          <span className={`w-1.5 h-1.5 rounded-full ${chMeta.dotCls}`} />{chMeta.label}
        </Badge>
      </TableCell>
      <TableCell className="max-w-[240px]">
        <div className="flex items-center gap-1.5">
          <p className="font-medium text-zinc-100 truncate">{ord.shipping_name}</p>
          {customerOrderCount > 1 && (
            <Badge variant="teal" className="px-1.5 py-0 text-[9.5px] shrink-0" title="Khách hàng có nhiều đơn trên hệ thống">
              <Users className="w-2.5 h-2.5" strokeWidth={1.75} />
              {customerOrderCount} đơn
            </Badge>
          )}
        </div>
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
      <TableCell className="text-right whitespace-nowrap font-mono tabular-nums">
        <p className="font-semibold text-zinc-100">{Number(ord.total_amount || 0).toLocaleString('vi-VN')} đ</p>
        {discountAmt > 0 && (
          <p className="text-[10px] text-emerald-400 mt-0.5 inline-flex items-center gap-1 justify-end">
            <Tag className="w-2.5 h-2.5" strokeWidth={1.75} />
            <span>-{discountAmt.toLocaleString('vi-VN')} đ</span>
            {ord.promotion_code && <span className="text-zinc-400">({ord.promotion_code})</span>}
          </p>
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <div className="flex flex-col items-start gap-1">
          {renderStatusBadge(ord.status)}
          {ord.status !== 'cancelled' && renderWarehouseStatusBadge(ord.warehouse_status)}
        </div>
      </TableCell>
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
                {mergedCount > 1 && (
                  <Badge variant="teal" className="px-1.5 py-0 text-[9.5px]">Gộp {mergedCount} đơn</Badge>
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
            title={canExpressPush ? 'Đẩy Hỏa tốc ngay sang VietShip' : 'Chỉ Quản lý kho hoặc Quản trị viên mới có quyền đẩy Hỏa tốc'}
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
          <span className="font-mono text-[11px] text-zinc-600">-</span>
        )}
      </TableCell>
    </TableRow>
  )
}

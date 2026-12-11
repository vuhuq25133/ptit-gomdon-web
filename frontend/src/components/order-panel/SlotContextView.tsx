import {
  CheckCircle2,
  Circle,
  AlertTriangle,
  Sparkles,
  MapPin,
  ShoppingBag,
  Info,
  X,
  Check,
  Loader2
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export type SlotStatus = {
  phone: boolean
  address: boolean
  product: boolean
  size: boolean
  completed: number
  total: number
}

export type DraftConflict = {
  field: 'phone' | 'address' | string
  current: string
  incoming: string
  incoming_city?: string | null
  message?: string
}

export type DraftContextItem = {
  base_code: string
  sku: string | null
  size: string | null
  name: string
  quantity: number
  unit_price: number
}

export type DraftContext = {
  channel: string
  sender_id: string
  sender_name?: string | null
  phone: string | null
  shipping_address: string | null
  shipping_city: string | null
  items: DraftContextItem[]
  pending_size: string | null
  pending_qty: number | null
  inquired_items: string[]
  conflicts: DraftConflict[]
  slots?: SlotStatus
  total_amount?: number
  order_id?: number | null
  order_code?: string | null
}

// Thanh 4 ô tiến độ (SĐT · Địa chỉ · Sản phẩm · Size)
export function SlotProgressBar({ slots }: { slots: SlotStatus }) {
  const entries = [
    { key: 'phone', label: 'SĐT', ok: slots.phone },
    { key: 'address', label: 'Địa chỉ', ok: slots.address },
    { key: 'product', label: 'Sản phẩm', ok: slots.product },
    { key: 'size', label: 'Size', ok: slots.size }
  ]

  return (
    <div className="px-3 py-2 border-b border-white/[0.07] bg-[#0D0E11] space-y-1.5">
      <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
        <span className="uppercase tracking-wider">KIỂM TRA THÔNG TIN</span>
        <span className={slots.completed === 4 ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
          {slots.completed}/4
        </span>
      </div>
      <div className="grid grid-cols-[0.8fr_1.05fr_1.35fr_0.8fr] gap-1">
        {entries.map((e) => (
          <div
            key={e.key}
            className={`flex items-center justify-center gap-1 py-1 px-1 rounded border text-[10px] font-medium whitespace-nowrap ${
              e.ok
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                : 'bg-[#14161A] border-white/[0.08] text-zinc-500'
            }`}
          >
            {e.ok ? (
              <CheckCircle2 className="w-3 h-3 shrink-0" strokeWidth={2} />
            ) : (
              <Circle className="w-2.5 h-2.5 shrink-0 text-amber-400/70" strokeWidth={2} />
            )}
            <span>{e.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// Chip cảnh báo xung đột SĐT / Địa chỉ kèm nút 1-click [Áp dụng] & [Bỏ qua]
export function ConflictBanner({
  conflicts,
  applyingField,
  onApply,
  onDismiss
}: {
  conflicts: DraftConflict[]
  applyingField: string | null
  onApply: (c: DraftConflict) => void
  onDismiss: (c: DraftConflict) => void
}) {
  if (!conflicts || conflicts.length === 0) return null

  return (
    <div className="mx-3 mt-2.5 space-y-1.5">
      {conflicts.map((c) => {
        const busy = applyingField === c.field
        const label = c.field === 'phone' ? 'SĐT mới' : 'Địa chỉ mới'
        return (
          <div
            key={c.field}
            className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs space-y-2"
          >
            <div className="flex items-start gap-2 text-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" strokeWidth={2} />
              <div className="min-w-0 flex-1 leading-snug">
                <span className="font-medium">Khách vừa nhắn {label}: </span>
                <span className="font-mono font-semibold text-white break-all">{c.incoming}</span>
                {c.incoming_city && <span className="text-amber-300/80"> ({c.incoming_city})</span>}
              </div>
            </div>
            <div className="flex items-center gap-1.5 justify-end">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={busy}
                onClick={() => onDismiss(c)}
                className="text-zinc-400 hover:text-zinc-200 h-6 px-2 text-[11px]"
              >
                <X className="w-3 h-3" strokeWidth={2} />
                Bỏ qua
              </Button>
              <Button
                type="button"
                size="xs"
                disabled={busy}
                onClick={() => onApply(c)}
                className="h-6 px-2.5 text-[11px]"
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" strokeWidth={2.2} />}
                Áp dụng
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Giao diện Cột 3 khi khách đang tư vấn (gom mảnh trên Redis, chưa có SĐT -> chưa ghi Silver)
export function ConsultationContextPanel({
  ctx,
  customerName
}: {
  ctx: DraftContext
  customerName?: string
}) {
  const slots: SlotStatus = ctx.slots || {
    phone: Boolean(ctx.phone),
    address: Boolean(ctx.shipping_address),
    product: (ctx.items?.length || 0) > 0,
    size: (ctx.items?.length || 0) > 0 && ctx.items.every((i) => Boolean(i.size)),
    completed: 0,
    total: 4
  }
  const subtotal = ctx.items.reduce((s, it) => s + Number(it.unit_price || 0) * Number(it.quantity || 1), 0)

  return (
    <div className="flex flex-col h-full bg-card text-foreground overflow-y-auto">
      <div className="px-3.5 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#38C6DF] shrink-0" strokeWidth={1.75} />
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">
              NHÁP TƯ VẤN
            </h2>
          </div>
          <p className="text-[11px] text-zinc-500 truncate mt-0.5">{customerName || ctx.sender_name || 'Khách mới'}</p>
        </div>
        <Badge variant="teal" className="uppercase tracking-wider shrink-0 text-[10px]">
          ĐANG TƯ VẤN
        </Badge>
      </div>

      <SlotProgressBar slots={slots} />

      <div className="p-3 space-y-3 flex-1 text-xs">
        {/* Sản phẩm đang tích lũy */}
        <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              MẶT HÀNG ({ctx.items.length})
            </span>
            {subtotal > 0 && <span className="text-zinc-200">{subtotal.toLocaleString('vi-VN')} đ</span>}
          </div>

          {ctx.items.length > 0 ? (
            <div className="space-y-1.5">
              {ctx.items.map((it, idx) => (
                <div
                  key={`${it.base_code}-${idx}`}
                  className="p-2 rounded bg-[#14161A] border border-white/[0.08] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-zinc-100 font-medium truncate">{it.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 font-mono text-[10.5px]">
                      {it.sku ? (
                        <span className="text-[#38C6DF]">{it.sku}</span>
                      ) : (
                        <span className="text-amber-300">Chưa chọn size</span>
                      )}
                      <span className="text-zinc-500">· x{it.quantity}</span>
                    </div>
                  </div>
                  <span className="font-mono text-zinc-200 shrink-0 tabular-nums">
                    {(it.unit_price * it.quantity).toLocaleString('vi-VN')} đ
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500">Khách chưa chốt mẫu áo cụ thể.</p>
          )}

          {(ctx.pending_size || ctx.pending_qty) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {ctx.pending_size && (
                <Badge variant="amber" className="text-[10px]">Size chờ ghép: {ctx.pending_size}</Badge>
              )}
              {ctx.pending_qty && (
                <Badge variant="amber" className="text-[10px]">SL chờ ghép: x{ctx.pending_qty}</Badge>
              )}
            </div>
          )}

          {ctx.inquired_items && ctx.inquired_items.length > 0 && (
            <div className="pt-1.5 border-t border-white/[0.07] text-[11px] text-zinc-400">
              <span className="text-zinc-500">Đang hỏi thăm: </span>
              {ctx.inquired_items.join(', ')}
            </div>
          )}
        </div>

        {/* Địa chỉ nếu khách đã nhắn trước SĐT */}
        {ctx.shipping_address && (
          <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
              ĐỊA CHỈ ĐÃ GHI NHẬN
            </div>
            <p className="text-zinc-200">{ctx.shipping_address}</p>
            {ctx.shipping_city && <p className="text-[11px] text-emerald-400 font-mono">{ctx.shipping_city}</p>}
          </div>
        )}

        <div className="p-2.5 rounded-lg bg-[#14161A] border border-white/[0.08] text-zinc-400 text-[11px] flex items-start gap-2 leading-relaxed">
          <Info className="w-3.5 h-3.5 text-[#38C6DF] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>
            Thông tin đang được ghi nhận tạm thời. Khi khách gửi <strong className="text-zinc-200 font-medium">SĐT</strong>, hệ thống sẽ tự động tạo đơn nháp hoàn chỉnh.
          </span>
        </div>
      </div>
    </div>
  )
}

import { ShoppingBag, Plus, Minus, Trash2, AlertTriangle, Tag, X, Loader2, Sparkles, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import SkuCombobox from '../SkuCombobox'
import type {
  ActiveVoucherChip,
  CatalogSkuOption,
  OrderItem,
  PricingPreview,
  StockOverflowMap
} from './orderPanelTypes'

type Props = {
  isDraft: boolean
  isModified: boolean
  items: OrderItem[]
  skuOptions: CatalogSkuOption[]
  overflowBySku: StockOverflowMap
  availableBySku: Record<string, number>
  note: string
  subtotal: number
  discountAmount: number
  orderPromotionCode?: string | null
  pricingPreview: PricingPreview | null
  voucherInput: string
  appliedVoucherCode: string
  voucherError: string | null
  applyingVoucher: boolean
  availableVouchers: ActiveVoucherChip[]
  shippingFee: number
  totalCod: number
  onAddItem: () => void
  onRemoveItem: (idx: number) => void
  onSkuChange: (idx: number, sku: string) => void
  onUpdateQty: (idx: number, delta: number) => void
  onChangeNote: (v: string) => void
  onChangeVoucherInput: (v: string) => void
  onApplyVoucher: (codeOverride?: string) => void
  onRemoveVoucher: () => void
  onRefreshCatalog: () => void
}

export default function OrderItemsCard({
  isDraft,
  isModified,
  items,
  skuOptions,
  overflowBySku,
  availableBySku,
  note,
  subtotal,
  discountAmount,
  orderPromotionCode,
  pricingPreview,
  voucherInput,
  appliedVoucherCode,
  voucherError,
  applyingVoucher,
  availableVouchers,
  shippingFee,
  totalCod,
  onAddItem,
  onRemoveItem,
  onSkuChange,
  onUpdateQty,
  onChangeNote,
  onChangeVoucherInput,
  onApplyVoucher,
  onRemoveVoucher,
  onRefreshCatalog
}: Props) {
  const autoBulkDiscount = isDraft ? (pricingPreview?.bulk_discount_amount || 0) : 0
  const voucherDiscount = isDraft ? (pricingPreview?.voucher_discount_amount || 0) : 0

  return (
    <>
      <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
            <ShoppingBag className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            <span>MẶT HÀNG ({items.length})</span>
          </div>
          {isDraft && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={onAddItem}
                  aria-label="Thêm mặt hàng mới"
                  className="font-mono text-[10px] hover:bg-primary hover:border-primary hover:text-white"
                >
                  <Plus className="w-3 h-3" strokeWidth={2.2} />
                  <span>Thêm</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Thêm 1 dòng sản phẩm mới vào đơn</TooltipContent>
            </Tooltip>
          )}
        </div>

        <div className="space-y-2">
          {items.map((item, idx) => {
            const skuKey = (item.sku || '').toUpperCase()
            const skuOverflow = isDraft ? overflowBySku[skuKey] : undefined
            const liveAvail = Object.prototype.hasOwnProperty.call(availableBySku, skuKey)
              ? availableBySku[skuKey]
              : null
            return (
              <div
                key={`${item.id ?? 'new'}-${idx}`}
                className={`p-2.5 rounded-md bg-[#14161A] border space-y-2 ${
                  skuOverflow ? 'border-red-500/45' : 'border-white/[0.08]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] text-zinc-400">
                      Mã SKU &amp; Phân loại {items.length > 1 ? `#${idx + 1}` : ''}
                    </label>
                    {isDraft && items.length > 1 && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => onRemoveItem(idx)}
                            aria-label={`Xóa mặt hàng ${idx + 1}`}
                            className="h-5 w-5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Xóa mặt hàng này</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                  {isDraft ? (
                    <SkuCombobox
                      value={item.sku}
                      currentName={item.name}
                      options={skuOptions}
                      onChange={(newSku) => onSkuChange(idx, newSku)}
                      onOpen={onRefreshCatalog}
                    />
                  ) : (
                    <div>
                      <p className="font-mono text-[11px] text-[#38C6DF]">{item.sku}</p>
                      <p className="text-xs font-medium text-zinc-200">{item.name}</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.07] gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10.5px] text-zinc-400">SL:</span>
                    {isDraft ? (
                      <div className="flex items-center border border-white/[0.10] rounded-md bg-[#0D0E11] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, -1)}
                          disabled={item.quantity <= 1}
                          className="p-1.5 text-zinc-300 hover:bg-[#1E2127] disabled:opacity-30 cursor-pointer transition-colors"
                          aria-label="Giảm số lượng"
                        >
                          <Minus className="w-3 h-3" strokeWidth={2} />
                        </button>
                        <span className="px-2.5 font-mono text-xs font-semibold text-zinc-100 min-w-[26px] text-center tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, 1)}
                          className="p-1.5 text-zinc-300 hover:bg-[#1E2127] cursor-pointer transition-colors"
                          aria-label="Tăng số lượng"
                        >
                          <Plus className="w-3 h-3" strokeWidth={2} />
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono font-semibold text-zinc-200 text-xs tabular-nums">x{item.quantity}</span>
                    )}

                    {skuOverflow ? (
                      <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                        <AlertTriangle className="w-2.5 h-2.5" strokeWidth={2} />
                        Vượt tồn (còn {skuOverflow.available})
                      </Badge>
                    ) : isDraft && liveAvail !== null ? (
                      <Badge
                        variant={liveAvail <= 0 ? 'destructive' : liveAvail <= 5 ? 'amber' : 'secondary'}
                        className="px-1.5 py-0 text-[10px] font-mono tabular-nums"
                      >
                        {liveAvail <= 0 ? 'Hết hàng' : `Kho còn ${liveAvail}`}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <p className="font-mono text-xs font-semibold text-zinc-100">
                      {(Number(item.unit_price) * Number(item.quantity)).toLocaleString('vi-VN')} đ
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">
                      {Number(item.unit_price).toLocaleString('vi-VN')} đ/cái
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="block text-[10.5px] text-zinc-400">Ghi chú đơn hàng</label>
            {isDraft && (
              <button
                type="button"
                onClick={() => {
                  const hasTag = /\[HỎA TỐC\]/i.test(note)
                  if (hasTag) {
                    onChangeNote(note.replace(/\s*\[HỎA TỐC\]\s*/gi, ' ').trim())
                  } else {
                    onChangeNote(note.trim() ? `[HỎA TỐC] ${note.trim()}` : '[HỎA TỐC]')
                  }
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                  /\[HỎA TỐC\]/i.test(note)
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-[#14161A] border-white/[0.10] text-zinc-400 hover:text-amber-300 hover:border-amber-400/40'
                }`}
                title="Đánh dấu đơn gấp để Quản lý kho ưu tiên soạn và đẩy Hỏa tốc"
              >
                <Zap className="w-2.5 h-2.5" strokeWidth={2} />
                <span>Yêu cầu Hỏa tốc</span>
              </button>
            )}
          </div>
          <Input
            type="text"
            value={note}
            disabled={!isDraft}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="Ví dụ: Gọi trước khi giao, yêu cầu Hỏa tốc..."
          />
        </div>
      </div>

      {/* Khối mã giảm giá & Tổng kết tiền */}
      <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-2 text-xs">
        {isDraft && (
          <div className="space-y-1.5 pb-2 border-b border-white/[0.07]">
            <label className="flex items-center gap-1.5 text-[10.5px] font-medium text-zinc-300">
              <Tag className="w-3 h-3 text-[#38C6DF]" strokeWidth={1.75} />
              <span>Mã khuyến mãi / Voucher</span>
            </label>
            <div className="flex items-center gap-1.5">
              <Input
                type="text"
                value={voucherInput}
                onChange={(e) => onChangeVoucherInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    onApplyVoucher()
                  }
                }}
                placeholder="VD: AW50K, PTIT15"
                className="h-8 font-mono uppercase text-xs bg-[#14161A]"
              />
              {appliedVoucherCode ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onRemoveVoucher}
                  className="h-8 px-2.5 shrink-0"
                  title="Gỡ mã giảm giá"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2} />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onApplyVoucher()}
                  disabled={applyingVoucher || !voucherInput.trim()}
                  className="h-8 px-3 shrink-0"
                >
                  {applyingVoucher ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Áp mã'}
                </Button>
              )}
            </div>

            {availableVouchers.length > 0 && !appliedVoucherCode && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {availableVouchers.slice(0, 4).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onApplyVoucher(v.code)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#17191D] border border-white/[0.08] hover:border-[#0E8FA6]/60 text-[10px] font-mono text-zinc-300 hover:text-[#38C6DF] transition-colors cursor-pointer"
                    title={v.name}
                  >
                    <span>{v.code}</span>
                  </button>
                ))}
              </div>
            )}

            {appliedVoucherCode && !voucherError && (
              <div className="flex items-center justify-between text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded px-2 py-1">
                <span className="font-mono font-medium">Đã áp dụng: {appliedVoucherCode}</span>
                <button
                  type="button"
                  onClick={onRemoveVoucher}
                  className="text-emerald-300/80 hover:text-white text-[10px] underline cursor-pointer"
                >
                  Gỡ mã
                </button>
              </div>
            )}

            {voucherError && (
              <p className="text-[11px] text-amber-300 flex items-start gap-1">
                <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{voucherError}</span>
              </p>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex justify-between text-zinc-400">
            <span>Tiền hàng ({items.reduce((acc, it) => acc + it.quantity, 0)} món)</span>
            <span className="font-mono text-zinc-200 tabular-nums">{subtotal.toLocaleString('vi-VN')} đ</span>
          </div>

          {isDraft && autoBulkDiscount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" strokeWidth={1.75} />
                <span>{pricingPreview?.bulk_promo_name || 'Ưu đãi mua nhiều'}</span>
              </span>
              <span className="font-mono tabular-nums">-{autoBulkDiscount.toLocaleString('vi-VN')} đ</span>
            </div>
          )}

          {isDraft && voucherDiscount > 0 && (
            <div className="flex justify-between text-[#38C6DF]">
              <span>Voucher ({pricingPreview?.voucher_code})</span>
              <span className="font-mono tabular-nums">-{voucherDiscount.toLocaleString('vi-VN')} đ</span>
            </div>
          )}

          {!isDraft && discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span>Khuyến mãi {orderPromotionCode ? `(${orderPromotionCode})` : ''}</span>
              <span className="font-mono tabular-nums">-{discountAmount.toLocaleString('vi-VN')} đ</span>
            </div>
          )}

          <div className="flex justify-between text-zinc-400">
            <span>Phí vận chuyển</span>
            <span className="font-mono text-emerald-400">{shippingFee.toLocaleString('vi-VN')} đ</span>
          </div>

          <Separator className="my-1.5" />

          <div className="flex justify-between items-baseline">
            <div>
              <span className="font-medium text-zinc-200 block">Tổng thu COD</span>
              {isModified && <span className="text-[10px] text-[#38C6DF]">Đã cập nhật theo thay đổi</span>}
            </div>
            <span className="font-mono text-base font-bold text-white tabular-nums">{totalCod.toLocaleString('vi-VN')} đ</span>
          </div>
        </div>
      </div>
    </>
  )
}

import { ShoppingBag, Plus, Minus, Trash2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import SkuCombobox from '../SkuCombobox'
import type { CatalogSkuOption, OrderItem, StockOverflowMap } from './orderPanelTypes'

type Props = {
  isDraft: boolean
  isModified: boolean
  items: OrderItem[]
  skuOptions: CatalogSkuOption[]
  overflowBySku: StockOverflowMap
  note: string
  subtotal: number
  shippingFee: number
  totalCod: number
  onAddItem: () => void
  onRemoveItem: (idx: number) => void
  onSkuChange: (idx: number, sku: string) => void
  onUpdateQty: (idx: number, delta: number) => void
  onChangeNote: (v: string) => void
  onRefreshCatalog: () => void
}

export default function OrderItemsCard({
  isDraft,
  isModified,
  items,
  skuOptions,
  overflowBySku,
  note,
  subtotal,
  shippingFee,
  totalCod,
  onAddItem,
  onRemoveItem,
  onSkuChange,
  onUpdateQty,
  onChangeNote,
  onRefreshCatalog
}: Props) {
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
            const skuOverflow = isDraft ? overflowBySku[(item.sku || '').toUpperCase()] : undefined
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
                      Mã SKU & Phân loại {items.length > 1 ? `#${idx + 1}` : ''}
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

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2 flex-wrap">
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
                    {skuOverflow && (
                      <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                        <AlertTriangle className="w-2.5 h-2.5" strokeWidth={2} />
                        Vượt tồn (còn {skuOverflow.available})
                      </Badge>
                    )}
                  </div>

                  <div className="text-right tabular-nums">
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
          <label className="block text-[10.5px] text-zinc-400 mb-1">Ghi chú đơn hàng</label>
          <Input
            type="text"
            value={note}
            disabled={!isDraft}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="Ghi chú giao hàng..."
          />
        </div>
      </div>

      <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-1.5 text-xs">
        <div className="flex justify-between text-zinc-400">
          <span>Tiền hàng ({items.reduce((acc, it) => acc + it.quantity, 0)} món)</span>
          <span className="font-mono text-zinc-200 tabular-nums">{subtotal.toLocaleString('vi-VN')} đ</span>
        </div>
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
    </>
  )
}

import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { CatalogSkuOption } from '../OrderPanel'
import { CATEGORY_LABELS, type StockMeta } from './skuComboboxUtils'

type SkuStockPortalProps = {
  option: CatalogSkuOption
  stock: StockMeta
  pos: { top: number; left: number }
}

function resolveOptionImage(option: CatalogSkuOption): string {
  if (option.image_url) return option.image_url
  const baseCode = option.base_code || option.sku.replace(/-(?:XXL|XL|S|M|L)$/i, '')
  return baseCode.startsWith('AW-') ? `/static/assets/products/${baseCode}.jpg` : ''
}

export default function SkuStockPortal({ option, stock, pos }: SkuStockPortalProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (typeof document === 'undefined') return null

  const imageSrc = resolveOptionImage(option)
  const showImage = Boolean(imageSrc && failedUrl !== imageSrc)

  return createPortal(
    <div
      style={{ top: pos.top, left: pos.left }}
      className="fixed z-[9999] w-[264px] pointer-events-none rounded-lg bg-[#111215] border border-white/[0.16] shadow-2xl shadow-black/75 p-3 space-y-2.5"
    >
      {showImage && (
        <div className="w-full h-40 rounded-md overflow-hidden bg-[#17191D] border border-white/[0.08] flex items-center justify-center">
          <img
            src={imageSrc}
            alt={option.name}
            className="w-full h-full object-contain"
            onError={() => setFailedUrl(imageSrc)}
          />
        </div>
      )}

      <div className="space-y-1.5 border-b border-white/[0.08] pb-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="font-mono text-[11px] font-semibold text-[#38C6DF] bg-[#0E8FA6]/12 border border-[#0E8FA6]/30 px-1.5 py-0.5 rounded">
            {option.sku}
          </span>
          <span className={`font-mono text-[10px] font-medium px-1.5 py-0.5 rounded border ${stock.badgeCls}`}>
            {stock.label}
          </span>
        </div>
        <p className="text-xs font-medium text-zinc-100 leading-snug">{option.name}</p>
        <div className="flex items-center justify-between text-[10.5px] text-zinc-400">
          <span>{CATEGORY_LABELS[option.category || ''] || 'AW Store'}</span>
          <span className="font-mono font-semibold text-zinc-100 tabular-nums">
            {Number(option.price || 0).toLocaleString('vi-VN')} đ
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10.5px]">
          <span className="text-zinc-400">Tồn kho khả dụng</span>
          <span className={`font-mono font-semibold tabular-nums ${stock.dotCls}`}>
            {stock.available} / {stock.initial}
          </span>
        </div>
        <div className="w-full h-1 rounded-full bg-white/[0.08] overflow-hidden">
          <div className={`h-full rounded-full transition-all ${stock.barCls}`} style={{ width: `${stock.pct}%` }} />
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
          <div className="rounded-md bg-[#17191D] border border-white/[0.08] py-1.5 px-1">
            <p className="font-mono text-[9px] uppercase text-zinc-500">Khả dụng</p>
            <p className={`font-mono text-xs font-semibold tabular-nums mt-0.5 ${stock.dotCls}`}>{stock.available}</p>
          </div>
          <div className="rounded-md bg-[#17191D] border border-white/[0.08] py-1.5 px-1">
            <p className="font-mono text-[9px] uppercase text-zinc-500">Giữ nháp</p>
            <p className="font-mono text-xs font-semibold tabular-nums mt-0.5 text-amber-300">{stock.reserved}</p>
          </div>
          <div className="rounded-md bg-[#17191D] border border-white/[0.08] py-1.5 px-1">
            <p className="font-mono text-[9px] uppercase text-zinc-500">Đã xuất</p>
            <p className="font-mono text-xs font-semibold tabular-nums mt-0.5 text-[#38C6DF]">{stock.sold}</p>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

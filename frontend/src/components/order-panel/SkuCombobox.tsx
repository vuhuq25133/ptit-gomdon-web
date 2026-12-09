import { useState, useMemo, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import type { CatalogSkuOption } from './OrderPanel'

type SkuComboboxProps = {
  value: string
  currentName?: string
  options: CatalogSkuOption[]
  onChange: (newSku: string) => void
  onOpen?: () => void
}

const CATEGORY_LABELS: Record<string, string> = {
  shirt: 'T-Shirt / Jersey',
  hoodie: 'Hoodie / Zip Hoodie',
  longsleeve: 'Áo dài tay (Longsleeve)',
  jacket: 'Áo khoác (Jacket)',
}

const CATEGORY_SEARCH_ALIASES: Record<string, string> = {
  shirt: 'shirt t-shirt tee jersey ao thun ao phong',
  hoodie: 'hoodie zip hoodie ao ni ao mu',
  longsleeve: 'longsleeve ao dai tay dai tay',
  jacket: 'jacket windbreaker ao khoac ao gio',
}

function normalizeSearch(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
}

function getStockMeta(opt: CatalogSkuOption) {
  const initial = opt.initial_stock ?? opt.stock ?? 20
  const sold = opt.sold_qty ?? 0
  const reserved = opt.reserved_qty ?? 0
  const available = opt.available_stock ?? Math.max(0, initial - sold)
  const pct = initial > 0 ? Math.min(100, Math.round((available / initial) * 100)) : 0

  if (available <= 0) {
    return {
      initial,
      sold,
      reserved,
      available,
      pct,
      label: 'Hết hàng',
      badgeCls: 'bg-red-500/10 text-red-300 border-red-500/25',
      barCls: 'bg-red-500',
      dotCls: 'text-red-400'
    }
  }
  if (available <= 5) {
    return {
      initial,
      sold,
      reserved,
      available,
      pct,
      label: 'Sắp hết',
      badgeCls: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
      barCls: 'bg-amber-400',
      dotCls: 'text-amber-400'
    }
  }
  return {
    initial,
    sold,
    reserved,
    available,
    pct,
    label: 'Còn hàng',
    badgeCls: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
    barCls: 'bg-emerald-500',
    dotCls: 'text-emerald-400'
  }
}

/**
 * Ô chọn SKU tích hợp tìm kiếm trực tiếp + Popup tồn kho live qua Portal
 */
export default function SkuCombobox({ value, currentName, options, onChange, onOpen }: SkuComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selectedOption = useMemo(
    () => options.find((opt) => opt.sku === value),
    [options, value]
  )

  const displayValue = selectedOption
    ? `${selectedOption.sku} - ${selectedOption.name}`
    : currentName
    ? `${value} - ${currentName}`
    : value

  const allOptions = useMemo(() => {
    if (!value || options.some((opt) => opt.sku === value)) return options
    return [{ sku: value, name: currentName || value, price: 0, available_stock: 0 }, ...options]
  }, [options, value, currentName])

  const filtered = useMemo(() => {
    const q = normalizeSearch(query.trim())
    if (!q) return allOptions
    const tokens = q.split(/\s+/).filter(Boolean)
    return allOptions.filter((opt) => {
      const catAlias = CATEGORY_SEARCH_ALIASES[opt.category || ''] || ''
      const extraKw = Array.isArray(opt.keywords) ? opt.keywords.join(' ') : ''
      const hay = normalizeSearch(
        `${opt.sku} ${opt.name} ${opt.base_name || ''} ${opt.category || ''} ${opt.size || ''} ${catAlias} ${extraKw}`
      )
      return tokens.every((tk) => hay.includes(tk))
    })
  }, [allOptions, query])

  const previewOption = open ? filtered[activeIndex] || null : null

  const updatePopupPos = (rowRect?: DOMRect) => {
    const boxRect = containerRef.current?.getBoundingClientRect()
    if (!boxRect) return
    const popupWidth = 264
    const popupHeight = 205
    const margin = 10
    const anchorTop = rowRect ? rowRect.top - 12 : boxRect.bottom + 8
    const clampedTop = Math.max(56, Math.min(anchorTop, window.innerHeight - popupHeight - margin))

    let left: number
    let top = clampedTop

    if (boxRect.left >= popupWidth + margin * 2) {
      left = boxRect.left - popupWidth - margin
    } else if (window.innerWidth - boxRect.right >= popupWidth + margin * 2) {
      left = boxRect.right + margin
    } else {
      top = Math.max(56, boxRect.top - popupHeight - 8)
      left = boxRect.left
    }

    left = Math.max(margin, Math.min(left, window.innerWidth - popupWidth - margin))
    setPopupPos({ top, left })
  }

  useEffect(() => {
    if (open) updatePopupPos()
  }, [open, query])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  const handleSelect = (sku: string) => {
    onChange(sku)
    setOpen(false)
    setQuery('')
    inputRef.current?.blur()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') setOpen(true)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, filtered.length - 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered[activeIndex]) {
        handleSelect(filtered[activeIndex].sku)
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      setQuery('')
      inputRef.current?.blur()
    }
  }

  const previewStock = previewOption ? getStockMeta(previewOption) : null

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          value={open ? query : displayValue}
          onFocus={() => {
            setOpen(true)
            setQuery('')
            onOpen?.()
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!open) setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          placeholder={`Tìm trong ${allOptions.length} mã SKU (VD: hoodie, jersey, XL)...`}
          className="w-full bg-[#0D0E11] border border-white/[0.10] focus:border-[#0E8FA6] rounded-md px-2.5 py-1.5 pr-12 text-xs text-[#38C6DF] font-mono placeholder:font-sans placeholder:text-zinc-500 outline-none transition-colors"
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {open && query && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                setQuery('')
                inputRef.current?.focus()
              }}
              className="text-zinc-400 hover:text-zinc-100 p-1 cursor-pointer"
              title="Xóa từ khóa tìm kiếm"
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault()
              if (open) {
                setOpen(false)
                setQuery('')
              } else {
                setOpen(true)
                setQuery('')
                onOpen?.()
                inputRef.current?.focus()
              }
            }}
            className="text-zinc-400 hover:text-zinc-100 p-1 cursor-pointer"
            title="Mở danh sách SKU"
            aria-label="Mở danh sách SKU"
          >
            {open ? (
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Danh sách xổ xuống: cố định tối đa 10 dòng (10 * 36px = 360px) */}
      {open && (
        <div className="absolute left-0 right-0 mt-1 z-40 rounded-lg bg-[#111215] border border-white/[0.14] shadow-xl shadow-black/60 overflow-hidden">
          <div className="px-2.5 py-1.5 bg-[#17191D] border-b border-white/[0.08] flex items-center justify-between font-mono text-[10px] text-zinc-400">
            <span>
              {query.trim()
                ? `${filtered.length} / ${allOptions.length} SKU`
                : `DANH MỤC (${allOptions.length} SKU)`}
            </span>
            <span className="text-zinc-500">Trỏ xem kho</span>
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-white/[0.05]">
            {filtered.length === 0 ? (
              <div className="h-[36px] px-3 flex items-center text-xs text-zinc-500">
                Không tìm thấy SKU khớp "{query}"
              </div>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.sku === value
                const isActive = idx === activeIndex
                const st = getStockMeta(opt)
                return (
                  <button
                    key={opt.sku}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSelect(opt.sku)
                    }}
                    onMouseEnter={(e) => {
                      setActiveIndex(idx)
                      updatePopupPos(e.currentTarget.getBoundingClientRect())
                    }}
                    className={`w-full h-[36px] px-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0E8FA6]/20 text-white'
                        : isActive
                        ? 'bg-[#1A1D23] text-zinc-100'
                        : 'text-zinc-300 hover:bg-[#17191D]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-medium text-[#38C6DF] shrink-0">
                        {opt.sku}
                      </span>
                      <span className="text-[11px] text-zinc-400 truncate">
                        · {opt.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className={`text-[10px] font-mono ${st.dotCls}`}>
                        {st.available}
                      </span>
                      {opt.price > 0 && (
                        <span className="text-[10px] font-mono text-zinc-300">
                          {Number(opt.price).toLocaleString('vi-VN')}đ
                        </span>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* Popup tồn kho live render qua Portal */}
      {open &&
        previewOption &&
        previewStock &&
        popupPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{ top: popupPos.top, left: popupPos.left }}
            className="fixed z-[9999] w-[264px] pointer-events-none rounded-lg bg-[#111215] border border-white/[0.16] shadow-2xl shadow-black/75 p-3 space-y-2.5"
          >
            <div className="space-y-1.5 border-b border-white/[0.08] pb-2.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-[#38C6DF] bg-[#0E8FA6]/12 border border-[#0E8FA6]/30 px-1.5 py-0.5 rounded">
                  {previewOption.sku}
                </span>
                <span className={`font-mono text-[10px] font-medium px-1.5 py-0.5 rounded border ${previewStock.badgeCls}`}>
                  {previewStock.label}
                </span>
              </div>
              <p className="text-xs font-medium text-zinc-100 leading-snug">
                {previewOption.name}
              </p>
              <div className="flex items-center justify-between text-[10.5px] text-zinc-400">
                <span>{CATEGORY_LABELS[previewOption.category || ''] || 'Alan Walker Store'}</span>
                <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                  {Number(previewOption.price || 0).toLocaleString('vi-VN')} đ
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-zinc-400">Tồn kho khả dụng</span>
                <span className={`font-mono font-semibold tabular-nums ${previewStock.dotCls}`}>
                  {previewStock.available} / {previewStock.initial}
                </span>
              </div>
              <div className="w-full h-1 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${previewStock.barCls}`}
                  style={{ width: `${previewStock.pct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
                <div className="rounded-md bg-[#17191D] border border-white/[0.08] py-1.5 px-1">
                  <p className="font-mono text-[9px] uppercase text-zinc-500">Khả dụng</p>
                  <p className={`font-mono text-xs font-semibold tabular-nums mt-0.5 ${previewStock.dotCls}`}>
                    {previewStock.available}
                  </p>
                </div>
                <div className="rounded-md bg-[#17191D] border border-white/[0.08] py-1.5 px-1">
                  <p className="font-mono text-[9px] uppercase text-zinc-500">Giữ nháp</p>
                  <p className="font-mono text-xs font-semibold tabular-nums mt-0.5 text-amber-300">
                    {previewStock.reserved}
                  </p>
                </div>
                <div className="rounded-md bg-[#17191D] border border-white/[0.08] py-1.5 px-1">
                  <p className="font-mono text-[9px] uppercase text-zinc-500">Đã xuất</p>
                  <p className="font-mono text-xs font-semibold tabular-nums mt-0.5 text-[#38C6DF]">
                    {previewStock.sold}
                  </p>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import type { CatalogSkuOption } from '../OrderPanel'
import { filterSkuOptions, getStockMeta } from './skuComboboxUtils'
import SkuStockPortal from './SkuStockPortal'

type SkuComboboxProps = {
  value: string
  currentName?: string
  options: CatalogSkuOption[]
  onChange: (newSku: string) => void
  onOpen?: () => void
}

// Combobox chọn SKU kèm popup tồn kho live qua Portal
export default function SkuCombobox({ value, currentName, options, onChange, onOpen }: SkuComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selectedOption = useMemo(() => options.find((opt) => opt.sku === value), [options, value])

  const displayValue = selectedOption
    ? `${selectedOption.sku} - ${selectedOption.name}`
    : currentName
    ? `${value} - ${currentName}`
    : value

  const allOptions = useMemo(() => {
    if (!value || options.some((opt) => opt.sku === value)) return options
    return [{ sku: value, name: currentName || value, price: 0, available_stock: 0 }, ...options]
  }, [options, value, currentName])

  const filtered = useMemo(() => filterSkuOptions(allOptions, query), [allOptions, query])
  const previewOption = open ? filtered[activeIndex] || null : null
  const previewStock = previewOption ? getStockMeta(previewOption) : null

  const updatePopupPos = (rowRect?: DOMRect) => {
    const rawBoxRect = containerRef.current?.getBoundingClientRect()
    if (!rawBoxRect) return

    // Quy đổi tọa độ về hệ CSS cục bộ khi html đang đặt zoom (VD: zoom: 1.25) để tránh lệch & khuyết mép dưới
    const rawZoom = parseFloat(window.getComputedStyle(document.documentElement).zoom || '1')
    const zoom = Number.isFinite(rawZoom) && rawZoom > 0 ? rawZoom : 1
    const vw = window.innerWidth / zoom
    const vh = window.innerHeight / zoom

    const boxLeft = rawBoxRect.left / zoom
    const boxRight = rawBoxRect.right / zoom
    const boxTop = rawBoxRect.top / zoom
    const boxBottom = rawBoxRect.bottom / zoom
    const rowTop = rowRect ? rowRect.top / zoom : boxBottom + 8

    const popupWidth = 264
    const popupHeight = 232
    const margin = 12
    const topMin = 56
    const topMax = Math.max(topMin, vh - popupHeight - margin)

    let left: number
    let top = Math.max(topMin, Math.min(rowTop - 12, topMax))

    // Ưu tiên đặt gọn sang bên trái ô SKU (khỏi đè dropdown); nếu hẹp mới chuyển sang phải hoặc lên trên
    if (boxLeft >= popupWidth + margin * 2) {
      left = boxLeft - popupWidth - margin
    } else if (vw - boxRight >= popupWidth + margin * 2) {
      left = boxRight + margin
    } else {
      left = Math.max(margin, Math.min(boxLeft, vw - popupWidth - margin))
      top = Math.max(topMin, Math.min(boxTop - popupHeight - margin, topMax))
    }

    left = Math.max(margin, Math.min(left, vw - popupWidth - margin))
    setPopupPos({ top: Math.round(top), left: Math.round(left) })
  }

  useEffect(() => {
    if (!open) return
    updatePopupPos()
    const handleResize = () => updatePopupPos()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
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
      if (filtered[activeIndex]) handleSelect(filtered[activeIndex].sku)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      setQuery('')
      inputRef.current?.blur()
    }
  }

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
            {open ? <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} /> : <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-40 rounded-lg bg-[#111215] border border-white/[0.14] shadow-xl shadow-black/60 overflow-hidden">
          <div className="px-2.5 py-1.5 bg-[#17191D] border-b border-white/[0.08] flex items-center justify-between font-mono text-[10px] text-zinc-400">
            <span>{query.trim() ? `${filtered.length} / ${allOptions.length} SKU` : `DANH MỤC (${allOptions.length} SKU)`}</span>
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
                      <span className="font-mono text-[11px] font-medium text-[#38C6DF] shrink-0">{opt.sku}</span>
                      <span className="text-[11px] text-zinc-400 truncate">· {opt.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className={`text-[10px] font-mono ${st.dotCls}`}>{st.available}</span>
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

      {open && previewOption && previewStock && popupPos && (
        <SkuStockPortal option={previewOption} stock={previewStock} pos={popupPos} />
      )}
    </div>
  )
}

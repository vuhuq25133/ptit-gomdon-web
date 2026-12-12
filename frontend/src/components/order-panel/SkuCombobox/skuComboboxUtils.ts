import type { CatalogSkuOption } from '../OrderPanel'

export const CATEGORY_LABELS: Record<string, string> = {
  shirt: 'T-Shirt / Jersey',
  hoodie: 'Hoodie / Zip Hoodie',
  longsleeve: 'Áo dài tay (Longsleeve)',
  jacket: 'Áo khoác (Jacket)'
}

export const CATEGORY_SEARCH_ALIASES: Record<string, string> = {
  shirt: 'shirt t-shirt tee jersey ao thun ao phong',
  hoodie: 'hoodie zip hoodie ao ni ao mu',
  longsleeve: 'longsleeve ao dai tay dai tay',
  jacket: 'jacket windbreaker ao khoac ao gio'
}

export type StockMeta = {
  initial: number
  sold: number
  reserved: number
  available: number
  pct: number
  label: string
  badgeCls: string
  barCls: string
  dotCls: string
}

export function normalizeSearch(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
}

export function getStockMeta(opt: CatalogSkuOption): StockMeta {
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

export function filterSkuOptions(options: CatalogSkuOption[], query: string): CatalogSkuOption[] {
  const q = normalizeSearch(query.trim())
  if (!q) return options
  const tokens = q.split(/\s+/).filter(Boolean)
  return options.filter((opt) => {
    const catAlias = CATEGORY_SEARCH_ALIASES[opt.category || ''] || ''
    const extraKw = Array.isArray(opt.keywords) ? opt.keywords.join(' ') : ''
    const hay = normalizeSearch(
      `${opt.sku} ${opt.name} ${opt.base_name || ''} ${opt.category || ''} ${opt.size || ''} ${catAlias} ${extraKw}`
    )
    return tokens.every((tk) => hay.includes(tk))
  })
}

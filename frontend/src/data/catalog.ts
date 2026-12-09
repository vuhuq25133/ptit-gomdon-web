import type { CatalogSkuOption } from '../components/order-panel/OrderPanel'

type BaseProductDef = {
  code: string
  name: string
  category: 'shirt' | 'hoodie' | 'longsleeve' | 'jacket'
  price: number
  keywords?: string[]
}

const SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const

const BASE_PRODUCTS: BaseProductDef[] = [
  // 1. SHIRT (28 mẫu)
  { code: 'AW-SHIRT-WUTJ', name: 'Walkers United Team Jersey', category: 'shirt', price: 636000, keywords: ['ao thun', 'jersey', 'united'] },
  { code: 'AW-SHIRT-FPT', name: 'Faded Play T-shirt', category: 'shirt', price: 331000, keywords: ['ao thun', 'faded play'] },
  { code: 'AW-SHIRT-WOWA', name: 'World Of Walker Anniversary T-Shirt', category: 'shirt', price: 596000, keywords: ['ao thun', 'anniversary'] },
  { code: 'AW-SHIRT-WRLS', name: 'WRL Speed Logo T-shirt', category: 'shirt', price: 596000, keywords: ['ao thun', 'speed logo'] },
  { code: 'AW-SHIRT-SST', name: 'Springseeker Sports T-shirt', category: 'shirt', price: 702000, keywords: ['ao thun', 'sports', 'springseeker'] },
  { code: 'AW-SHIRT-MCT', name: '"Monster" Core T-Shirt', category: 'shirt', price: 596000, keywords: ['ao thun', 'monster core'] },
  { code: 'AW-SHIRT-ROTD', name: 'Rise Of The Drone Vintage T-Shirt', category: 'shirt', price: 596000, keywords: ['ao thun', 'drone', 'vintage'] },
  { code: 'AW-SHIRT-ENCT', name: 'Encyclopedia T-shirt', category: 'shirt', price: 768000, keywords: ['ao thun', 'encyclopedia'] },
  { code: 'AW-SHIRT-WOW97', name: "World of Walker '97' Jersey", category: 'shirt', price: 768000, keywords: ['jersey', '97'] },
  { code: 'AW-SHIRT-W8HJ', name: 'Walker 8 Hockey Jersey', category: 'shirt', price: 993000, keywords: ['hockey', 'jersey', '8'] },
  { code: 'AW-SHIRT-W0HJ', name: 'Walker 0 Hockey Jersey', category: 'shirt', price: 1297000, keywords: ['hockey', 'jersey', '0'] },
  { code: 'AW-SHIRT-SLT', name: 'Snake Logo Tee', category: 'shirt', price: 120000, keywords: ['ao thun', 'snake', 'tee'] },
  { code: 'AW-SHIRT-CCTJ', name: 'Creator Circle - Tribe Jersey', category: 'shirt', price: 662000, keywords: ['creator circle', 'tribe jersey'] },
  { code: 'AW-SHIRT-CPOTJ', name: 'CheckPoint One - Tribe Jersey', category: 'shirt', price: 662000, keywords: ['checkpoint one', 'tribe jersey'] },
  { code: 'AW-SHIRT-UFTJ', name: 'Unity Force - Tribe Jersey', category: 'shirt', price: 662000, keywords: ['unity force', 'tribe jersey'] },
  { code: 'AW-SHIRT-DST', name: 'Drone Sketch T-shirt', category: 'shirt', price: 847000, keywords: ['ao thun', 'drone sketch'] },
  { code: 'AW-SHIRT-UWT', name: 'Unite Walkers T-shirt', category: 'shirt', price: 847000, keywords: ['ao thun', 'unite walkers'] },
  { code: 'AW-SHIRT-WOWCT', name: 'World of Walker Core Tee', category: 'shirt', price: 212000, keywords: ['ao thun', 'core tee'] },
  { code: 'AW-SHIRT-WWFT', name: 'Walker Washed Fitted Tee', category: 'shirt', price: 128000, keywords: ['ao thun', 'washed', 'fitted', '1997'] },
  { code: 'AW-SHIRT-EOTW', name: 'End Of The World T-Shirt', category: 'shirt', price: 464000, keywords: ['ao thun', 'end of the world'] },
  { code: 'AW-SHIRT-FGT', name: 'Faded Grafitti T-shirt', category: 'shirt', price: 596000, keywords: ['ao thun', 'graffiti', 'grafitti'] },
  { code: 'AW-SHIRT-W8BJ', name: 'Walker 8 Baseball Jersey', category: 'shirt', price: 794000, keywords: ['baseball', 'jersey', '8'] },
  { code: 'AW-SHIRT-W0BJ', name: 'Walker 0 Baseball Jersey', category: 'shirt', price: 1297000, keywords: ['baseball', 'jersey', '0'] },
  { code: 'AW-SHIRT-TUT', name: 'Tired Unity T-shirt', category: 'shirt', price: 583000, keywords: ['ao thun', 'tired unity'] },
  { code: 'AW-SHIRT-T0T', name: 'Tired "0" Tee', category: 'shirt', price: 847000, keywords: ['ao thun', 'tired 0'] },
  { code: 'AW-SHIRT-WGJ', name: 'Walker Gaming Jersey', category: 'shirt', price: 662000, keywords: ['gaming', 'jersey'] },
  { code: 'AW-SHIRT-WOWST', name: 'World of Walker Skyline T-shirt', category: 'shirt', price: 450000, keywords: ['ao thun', 'skyline'] },
  { code: 'AW-SHIRT-98RJ', name: "98' Replica Jersey", category: 'shirt', price: 1165000, keywords: ['98', 'replica', 'jersey'] },

  // 2. HOODIE (23 mẫu)
  { code: 'AW-HOOD-UPHBK', name: 'Unity Patch Hoodie / Black', category: 'hoodie', price: 1033000, keywords: ['den', 'black', 'unity patch'] },
  { code: 'AW-HOOD-UPHBL', name: 'Unity Patch Hoodie / Blue', category: 'hoodie', price: 1033000, keywords: ['xanh', 'blue', 'unity patch'] },
  { code: 'AW-HOOD-WRLTZ', name: 'WRL Team Zip Hoodie', category: 'hoodie', price: 1165000, keywords: ['zip', 'khoa keo', 'team'] },
  { code: 'AW-HOOD-WRLSH', name: 'WRL Speed Hoodie', category: 'hoodie', price: 1165000, keywords: ['speed'] },
  { code: 'AW-HOOD-OAW', name: 'The Original AW Hoodie', category: 'hoodie', price: 768000, keywords: ['original'] },
  { code: 'AW-HOOD-MCKZH', name: '"Monster" Core Kids Zip Hoodie', category: 'hoodie', price: 768000, keywords: ['kids', 'zip', 'monster'] },
  { code: 'AW-HOOD-MCH', name: '"Monster" Core Hoodie', category: 'hoodie', price: 1165000, keywords: ['monster'] },
  { code: 'AW-HOOD-HHH', name: 'Heading Home Hoodie', category: 'hoodie', price: 1165000, keywords: ['heading home'] },
  { code: 'AW-HOOD-ATL8', name: 'Atlantis "8" Hoodie', category: 'hoodie', price: 1165000, keywords: ['atlantis 8'] },
  { code: 'AW-HOOD-ATL0', name: 'Atlantis "0" Hoodie', category: 'hoodie', price: 1430000, keywords: ['atlantis 0'] },
  { code: 'AW-HOOD-ENCH', name: 'Encyclopedia Hoodie', category: 'hoodie', price: 1562000, keywords: ['encyclopedia'] },
  { code: 'AW-HOOD-WCH', name: 'Walker Core Hoodie', category: 'hoodie', price: 264000, keywords: ['core hoodie'] },
  { code: 'AW-HOOD-NAH', name: 'NOT ALONE Hoodie', category: 'hoodie', price: 264000, keywords: ['not alone'] },
  { code: 'AW-HOOD-WWLH', name: 'Walkerworld Logo Hoodie', category: 'hoodie', price: 250000, keywords: ['walkerworld'] },
  { code: 'AW-HOOD-WTDH', name: 'Watch The Drone Hoodie', category: 'hoodie', price: 1165000, keywords: ['watch the drone'] },
  { code: 'AW-HOOD-FGHOW', name: 'Faded Grafitti Hoodie (Off white)', category: 'hoodie', price: 1165000, keywords: ['trang', 'off white', 'graffiti', 'grafitti'] },
  { code: 'AW-HOOD-FGHBK', name: 'Faded Graffiti Hoodie (Black)', category: 'hoodie', price: 1165000, keywords: ['den', 'black', 'graffiti', 'grafitti'] },
  { code: 'AW-HOOD-PD8H', name: 'Prophecy Disc VIII Hoodie', category: 'hoodie', price: 1165000, keywords: ['prophecy'] },
  { code: 'AW-HOOD-TUH', name: 'Tired Unity Hoodie', category: 'hoodie', price: 1165000, keywords: ['tired unity'] },
  { code: 'AW-HOOD-T0H', name: 'Tired "0" Hoodie', category: 'hoodie', price: 1694000, keywords: ['tired 0'] },
  { code: 'AW-HOOD-WGH', name: 'Walker Gaming Hoodie', category: 'hoodie', price: 794000, keywords: ['gaming'] },
  { code: 'AW-HOOD-WOWSZ', name: 'World of Walker Skyline Zip Hoodie', category: 'hoodie', price: 927000, keywords: ['skyline', 'zip'] },
  { code: 'AW-HOOD-WOWSH', name: 'World Of Walker Skyline Hoodie', category: 'hoodie', price: 847000, keywords: ['skyline'] },

  // 3. LONGSLEEVE (4 mẫu)
  { code: 'AW-LS-WRLL', name: 'WRL Logo Longsleeve', category: 'longsleeve', price: 636000, keywords: ['ao dai tay', 'dai tay'] },
  { code: 'AW-LS-FGL', name: 'Faded Grafitti Longsleeve', category: 'longsleeve', price: 662000, keywords: ['ao dai tay', 'dai tay', 'graffiti', 'grafitti'] },
  { code: 'AW-LS-HHL', name: 'Heading Home Longsleeve', category: 'longsleeve', price: 636000, keywords: ['ao dai tay', 'dai tay', 'heading home'] },
  { code: 'AW-LS-PD8L', name: 'Prophecy Disc VIII Longsleeve', category: 'longsleeve', price: 662000, keywords: ['ao dai tay', 'dai tay', 'prophecy'] },

  // 4. JACKET (3 mẫu)
  { code: 'AW-JKT-CLV1', name: 'Core LV1 Windbreaker', category: 'jacket', price: 1165000, keywords: ['ao khoac', 'ao gio', 'windbreaker'] },
  { code: 'AW-JKT-TLSJ', name: 'The Legendary Sandstone Jacket', category: 'jacket', price: 5134000, keywords: ['ao khoac', 'sandstone', 'legendary'] },
  { code: 'AW-JKT-AWF1', name: 'Alan Walker F1 Stage Jacket', category: 'jacket', price: 4341000, keywords: ['ao khoac', 'f1', 'stage jacket'] },
]

function defaultInitialStock(sku: string, size: string): number {
  let seed = 0
  for (let i = 0; i < sku.length; i++) {
    seed += (i + 1) * sku.charCodeAt(i)
  }
  if (size === 'M' || size === 'L' || size === 'XL') {
    return 12 + (seed % 29)
  }
  const val = seed % 20
  return val >= 2 ? val : 3
}

/**
 * Đủ 290 mã SKU (58 mẫu x 5 size S..XXL) đồng bộ 1-1 với `middleware/app/core/catalog.py`.
 * Khi Backend trả dữ liệu live từ `/api/orders/catalog`, hệ thống sẽ ghi đè tồn kho thực tế lên danh mục này.
 */
export const FULL_CATALOG_SKUS: CatalogSkuOption[] = BASE_PRODUCTS.flatMap((base) =>
  SIZES.map((size) => {
    const sku = `${base.code}-${size}`
    const initial = defaultInitialStock(sku, size)
    return {
      sku,
      name: `${base.name} - Size ${size}`,
      base_name: base.name,
      category: base.category,
      size,
      price: base.price,
      stock: initial,
      initial_stock: initial,
      sold_qty: 0,
      reserved_qty: 0,
      available_stock: initial,
      keywords: base.keywords,
    }
  })
)

/**
 * Hợp nhất dữ liệu tồn kho live từ Backend vào toàn bộ 290 SKU để không bao giờ sót mặt hàng nào.
 */
export function mergeLiveCatalog(liveItems: CatalogSkuOption[]): CatalogSkuOption[] {
  const bySku = new Map<string, CatalogSkuOption>()
  for (const item of FULL_CATALOG_SKUS) {
    bySku.set(item.sku, item)
  }
  for (const live of liveItems) {
    if (!live?.sku) continue
    const existing = bySku.get(live.sku)
    bySku.set(live.sku, {
      ...existing,
      ...live,
      keywords: existing?.keywords || live.keywords,
    })
  }
  return Array.from(bySku.values())
}

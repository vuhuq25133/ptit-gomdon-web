export type OrderItem = {
  id?: number
  sku: string
  name: string
  product_name?: string
  quantity: number
  unit_price: number | string
  price?: number | string
  total_price?: number | string
}

export type OrderDetail = {
  id: number
  order_code: string
  customer_id?: number | null
  status: 'draft' | 'processing' | 'dispatching' | 'pushed_to_vietship' | 'packed' | 'shipping' | 'delivered' | 'returned' | 'cancelled' | string
  subtotal_amount?: number | string
  discount_amount?: number | string
  promotion_code?: string | null
  total_amount: number | string
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  source_channel: string
  vietship_order_id?: string | null
  tracking_code?: string | null
  warehouse_status?: string | null
  customer_order_count?: number
  note?: string
  created_at: string
  items?: OrderItem[]
}

export type PricingPreview = {
  total_qty: number
  subtotal_amount: number
  bulk_promo_code: string | null
  bulk_promo_name: string | null
  bulk_discount_amount: number
  voucher_code: string | null
  voucher_name: string | null
  voucher_discount_amount: number
  discount_amount: number
  promotion_code: string | null
  total_amount: number
}

export type ActiveVoucherChip = {
  id: number
  code: string
  name: string
  promo_type: string
  discount_value: number
  min_order_amount: number
  is_auto: boolean
  is_active: boolean
}

export type CatalogSkuOption = {
  sku: string
  base_code?: string
  name: string
  base_name?: string
  price: number
  category?: string
  size?: string
  stock?: number
  initial_stock?: number
  low_stock_threshold?: number
  sold_qty?: number
  reserved_qty?: number
  available_stock?: number
  image_url?: string
  keywords?: string[]
}

export type StockOverflowMap = Record<string, { requested: number; available: number }>

// Danh mục 34 tỉnh/thành phố sau sáp nhập (Nghị quyết 202/2025/QH15)
export const VIETNAM_PROVINCES_34 = [
  'Hà Nội', 'Hồ Chí Minh', 'Hải Phòng', 'Đà Nẵng', 'Cần Thơ', 'Huế',
  'An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng', 'Điện Biên', 'Đắk Lắk',
  'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Tĩnh', 'Hưng Yên', 'Khánh Hòa',
  'Lai Châu', 'Lạng Sơn', 'Lào Cai', 'Lâm Đồng', 'Nghệ An', 'Ninh Bình',
  'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh',
  'Thái Nguyên', 'Thanh Hóa', 'Tuyên Quang', 'Vĩnh Long'
]

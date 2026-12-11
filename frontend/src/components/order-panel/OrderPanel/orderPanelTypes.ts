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
  total_amount: number | string
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  source_channel: string
  vietship_order_id?: string | null
  tracking_code?: string | null
  note?: string
  created_at: string
  items?: OrderItem[]
}

export type CatalogSkuOption = {
  sku: string
  name: string
  base_name?: string
  price: number
  category?: string
  size?: string
  stock?: number
  initial_stock?: number
  sold_qty?: number
  reserved_qty?: number
  available_stock?: number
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

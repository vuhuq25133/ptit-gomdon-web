import { CHANNEL_META, formatAddressDisplay, type OrderItemSummary } from '@/components/orders-dashboard/orderDashboardShared'

export type WarehouseInfo = {
  warehouse_code: string
  warehouse_name: string
  address: string
  phone: string
}

export type InventoryRow = {
  sku: string
  base_code: string
  product_name: string
  category: string
  size: string
  unit_price: number
  base_stock: number
  sold_qty: number
  reserved_qty: number
  available_stock: number
  low_stock_threshold: number
  is_low_stock: boolean
  is_out_of_stock: boolean
  image_url: string
  updated_at: string
}

export type InventorySummary = {
  total_skus: number
  total_base_stock: number
  total_available: number
  total_sold: number
  low_stock_count: number
  out_of_stock_count: number
}

export type FulfillmentRow = {
  fulfillment_id: number
  order_id: number
  warehouse_status: 'pending_pick' | 'picking' | 'packed_ready' | 'handed_over'
  warehouse_code: string
  packer_name: string | null
  package_weight_gram: number | null
  warehouse_note: string | null
  packed_at: string | null
  handed_over_at: string | null
  order_code: string
  source_channel: string
  order_status: string
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_city: string
  subtotal_amount: number | string
  discount_amount: number | string
  promotion_code: string | null
  total_amount: number | string
  vietship_order_id: string | null
  tracking_code: string | null
  order_note: string | null
  created_at: string
  items: OrderItemSummary[]
}

export type StockMovementRow = {
  id: number
  sku: string
  product_name: string
  movement_type: string
  quantity_delta: number
  balance_after: number
  reference_order_code: string | null
  note: string | null
  actor: string | null
  created_at: string
}

export type WarehouseSection = 'fulfillments' | 'inventory' | 'movements'
export type StockFilterMode = 'all' | 'low_or_out' | 'low' | 'out'
export type FulfillmentFilterStatus = 'all' | 'open' | 'pending_pick' | 'picking' | 'packed_ready' | 'handed_over'

export const MOVEMENT_LABEL: Record<string, { label: string; variant: 'emerald' | 'amber' | 'teal' | 'destructive' | 'secondary' }> = {
  import: { label: 'Nhập kho', variant: 'emerald' },
  adjust: { label: 'Điều chỉnh', variant: 'amber' },
  sale: { label: 'Xuất bán / Giữ tồn', variant: 'teal' },
  cancel_restore: { label: 'Hoàn hủy đơn', variant: 'secondary' },
  return_restore: { label: 'Hoàn trả hàng', variant: 'destructive' }
}

const WAREHOUSE_STATUS_TEXT: Record<FulfillmentRow['warehouse_status'], string> = {
  pending_pick: 'Chờ soạn hàng',
  picking: 'Đang soạn & đóng gói',
  packed_ready: 'Đã đóng gói (Chờ bàn giao)',
  handed_over: 'Đã bàn giao ĐVVC'
}

export function isExpressRequestedNote(note?: string | null): boolean {
  if (!note) return false
  return /(\[hỏa tốc\]|hỏa tốc|hoa toc|giao gấp|cần gấp)/i.test(note)
}

export function cleanOrderNoteForDisplay(note?: string | null): string {
  const s = (note || '').trim()
  if (!s) return ''
  if (/^Đơn nháp (Facebook|Zalo) (sinh tự động|cập nhật) từ hội thoại$/i.test(s)) return ''
  return s
}

function escapePrintHtml(text?: string | number | null): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function printPackingSlipDocument(
  order: FulfillmentRow,
  warehouse: WarehouseInfo,
  currentWeight: string,
  currentPackNote: string
) {
  const channelLabel = CHANNEL_META[order.source_channel]?.label || order.source_channel
  const statusLabel = WAREHOUSE_STATUS_TEXT[order.warehouse_status] || order.warehouse_status
  const createdStr = new Date(order.created_at).toLocaleString('vi-VN')
  const orderNote = cleanOrderNoteForDisplay(order.order_note)
  const weightVal = parseInt(currentWeight, 10) || order.package_weight_gram || 500
  const packNote = (currentPackNote || order.warehouse_note || '').trim()
  const subtotalAmt = Number(order.subtotal_amount || order.total_amount || 0)
  const discountAmt = Number(order.discount_amount || 0)
  const totalAmt = Number(order.total_amount || 0)

  const itemRowsHtml = (order.items || [])
    .map(
      (it, idx) => `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td class="mono"><strong>${escapePrintHtml(it.sku)}</strong></td>
          <td>${escapePrintHtml(it.name)}</td>
          <td class="mono" style="text-align:center;"><strong>×${Number(it.quantity || 1)}</strong></td>
          <td class="mono" style="text-align:right;">${(Number(it.unit_price || 0) * Number(it.quantity || 1)).toLocaleString('vi-VN')} đ</td>
        </tr>
      `
    )
    .join('')

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Phiếu đóng gói - ${escapePrintHtml(order.order_code)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0 auto;
      padding: 0;
      max-width: 720px;
      font-family: "Segoe UI", Arial, sans-serif;
      font-size: 12.5px;
      line-height: 1.45;
      color: #111827;
      background: #ffffff;
    }
    .sheet { border: 1.5px solid #1f2937; border-radius: 8px; padding: 18px 20px; page-break-inside: avoid; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #1f2937; padding-bottom: 12px; margin-bottom: 14px; }
    .brand { font-size: 16px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    .sub { font-size: 11px; color: #4b5563; margin-top: 2px; }
    .badge { display: inline-block; border: 1px solid #374151; border-radius: 4px; padding: 2px 8px; font-size: 11px; font-weight: 600; }
    .mono { font-family: Consolas, "Courier New", monospace; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
    .box { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; }
    .box-title { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #4b5563; margin-bottom: 5px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
    .summary { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; border-top: 1px solid #d1d5db; padding-top: 10px; }
    .totals { min-width: 240px; }
    .totals-row { display: flex; justify-content: space-between; margin-bottom: 4px; }
    .totals-final { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; border-top: 1.5px solid #1f2937; padding-top: 6px; margin-top: 6px; }
    .signs { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 22px; padding-top: 10px; border-top: 1px dashed #9ca3af; text-align: center; font-size: 11.5px; }
    .sign-space { height: 42px; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">GOMDON HUB · PHIẾU ĐÓNG GÓI</div>
        <div class="sub">Mã đơn: <strong class="mono">${escapePrintHtml(order.order_code)}</strong> · Kênh: <strong>${escapePrintHtml(channelLabel)}</strong> · Tạo lúc: ${escapePrintHtml(createdStr)}</div>
        ${order.tracking_code ? `<div class="sub">Mã vận đơn VietShip: <strong class="mono">${escapePrintHtml(order.tracking_code)}</strong></div>` : ''}
      </div>
      <div style="text-align:right;">
        <span class="badge">${escapePrintHtml(statusLabel)}</span>
        <div class="sub mono" style="margin-top:4px;">Khối lượng: <strong>${weightVal}g</strong></div>
      </div>
    </div>

    <div class="grid-2">
      <div class="box">
        <div class="box-title">Từ kho xuất hàng</div>
        <div><strong>${escapePrintHtml(warehouse.warehouse_name)}</strong></div>
        <div>${escapePrintHtml(warehouse.address)}</div>
        <div class="mono">ĐT: ${escapePrintHtml(warehouse.phone)}</div>
      </div>
      <div class="box">
        <div class="box-title">Đến người nhận</div>
        <div><strong>${escapePrintHtml(order.shipping_name)}</strong></div>
        <div class="mono">SĐT: ${escapePrintHtml(order.shipping_phone)}</div>
        <div>${escapePrintHtml(formatAddressDisplay(order.shipping_address, order.shipping_city))}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center;">#</th>
          <th style="width:150px;">Mã SKU</th>
          <th>Tên sản phẩm</th>
          <th style="width:56px;text-align:center;">SL</th>
          <th style="width:110px;text-align:right;">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${itemRowsHtml}</tbody>
    </table>

    <div class="summary">
      <div style="flex:1;font-size:11.5px;">
        ${orderNote ? `<div><strong>Ghi chú đơn:</strong> ${escapePrintHtml(orderNote)}</div>` : ''}
        ${packNote ? `<div><strong>Ghi chú đóng gói:</strong> ${escapePrintHtml(packNote)}</div>` : ''}
        ${!orderNote && !packNote ? '<div style="color:#6b7280;">Kiểm tra đủ số lượng SKU và niêm phong trước khi bàn giao VietShip.</div>' : ''}
      </div>
      <div class="totals">
        ${discountAmt > 0 ? `<div class="totals-row"><span>Tạm tính:</span><span class="mono">${subtotalAmt.toLocaleString('vi-VN')} đ</span></div><div class="totals-row"><span>Khuyến mãi${order.promotion_code ? ` (${escapePrintHtml(order.promotion_code)})` : ''}:</span><span class="mono">-${discountAmt.toLocaleString('vi-VN')} đ</span></div>` : ''}
        <div class="totals-final">
          <span>Thu hộ (COD):</span>
          <span class="mono">${totalAmt.toLocaleString('vi-VN')} đ</span>
        </div>
      </div>
    </div>

    <div class="signs">
      <div><strong>Nhân viên đóng gói</strong><div class="sign-space"></div><div>(Ký &amp; ghi rõ họ tên)</div></div>
      <div><strong>Bưu tá VietShip nhận hàng</strong><div class="sign-space"></div><div>(Ký &amp; ghi rõ họ tên)</div></div>
    </div>
  </div>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe)
    window.print()
    return
  }
  doc.open()
  doc.write(html)
  doc.close()

  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
  }
  iframe.contentWindow.onafterprint = cleanup
  setTimeout(() => {
    iframe.contentWindow?.focus()
    iframe.contentWindow?.print()
    setTimeout(cleanup, 60000)
  }, 80)
}

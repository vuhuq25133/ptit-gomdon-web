import { Loader2, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  CHANNEL_META,
  formatAddressDisplay,
  renderWarehouseStatusBadge
} from '@/components/orders-dashboard/orderDashboardShared'
import {
  cleanOrderNoteForDisplay,
  printPackingSlipDocument,
  type FulfillmentRow,
  type InventoryRow,
  type WarehouseInfo
} from './warehouseTypes'

type WarehouseDialogsProps = {
  warehouseInfo: WarehouseInfo
  // Dialog 1: Stock Adjust
  stockModalItem: InventoryRow | null
  stockMoveType: 'import' | 'adjust'
  stockDelta: string
  stockUnitPrice: string
  stockLowThresh: string
  stockNote: string
  submittingStock: boolean
  onCloseStockModal: () => void
  onChangeStockMoveType: (v: 'import' | 'adjust') => void
  onChangeStockDelta: (v: string) => void
  onChangeStockUnitPrice: (v: string) => void
  onChangeStockLowThresh: (v: string) => void
  onChangeStockNote: (v: string) => void
  onSubmitStockAdjust: () => void
  // Dialog 2: Packing Slip
  slipOrder: FulfillmentRow | null
  slipWeight: string
  slipNote: string
  savingSlip: boolean
  updatingOrderId: number | null
  slipFeedback: { type: 'success' | 'warning'; text: string } | null
  onCloseSlip: () => void
  onChangeSlipWeight: (v: string) => void
  onChangeSlipNote: (v: string) => void
  onSaveSlipMetadata: () => void
  onAdvanceFromSlip: (row: FulfillmentRow, nextStatus: FulfillmentRow['warehouse_status']) => void
}

export default function WarehouseDialogs({
  warehouseInfo,
  stockModalItem,
  stockMoveType,
  stockDelta,
  stockUnitPrice,
  stockLowThresh,
  stockNote,
  submittingStock,
  onCloseStockModal,
  onChangeStockMoveType,
  onChangeStockDelta,
  onChangeStockUnitPrice,
  onChangeStockLowThresh,
  onChangeStockNote,
  onSubmitStockAdjust,
  slipOrder,
  slipWeight,
  slipNote,
  savingSlip,
  updatingOrderId,
  slipFeedback,
  onCloseSlip,
  onChangeSlipWeight,
  onChangeSlipNote,
  onSaveSlipMetadata,
  onAdvanceFromSlip
}: WarehouseDialogsProps) {
  const previewNewBase = stockModalItem ? stockModalItem.base_stock + (parseInt(stockDelta, 10) || 0) : 0
  const previewNewAvail = stockModalItem ? previewNewBase - stockModalItem.sold_qty : 0
  const canEditSlip = slipOrder ? slipOrder.warehouse_status === 'picking' || slipOrder.warehouse_status === 'packed_ready' : false

  return (
    <>
      {/* DIALOG 1: NHẬP / ĐIỀU CHỈNH TỒN KHO */}
      <Dialog open={!!stockModalItem} onOpenChange={(open) => { if (!open) onCloseStockModal() }}>
        <DialogContent className="max-w-md">
          {stockModalItem && (
            <>
              <DialogHeader>
                <DialogTitle className="font-mono text-sm text-[#38C6DF]">
                  Nhập / Điều chỉnh tồn kho · {stockModalItem.sku}
                </DialogTitle>
                <DialogDescription>{stockModalItem.product_name}</DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#0D0E11] border border-white/[0.08] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] text-zinc-500">Tổng nhập hiện tại</p>
                    <p className="font-mono text-sm font-semibold text-zinc-100 tabular-nums">{stockModalItem.base_stock}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500">Đã giữ / Xuất</p>
                    <p className="font-mono text-sm font-semibold text-amber-300 tabular-nums">{stockModalItem.sold_qty}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500">Khả dụng hiện tại</p>
                    <p className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">{stockModalItem.available_stock}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">Loại phiếu</label>
                    <Select value={stockMoveType} onValueChange={(v) => onChangeStockMoveType(v as 'import' | 'adjust')}>
                      <SelectTrigger className="bg-[#090A0C]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="import">Nhập bổ sung (import)</SelectItem>
                        <SelectItem value="adjust">Điều chỉnh kiểm kê (adjust)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">
                      Số lượng {stockMoveType === 'import' ? '(dương)' : '(+/-)'}
                    </label>
                    <Input
                      type="number"
                      value={stockDelta}
                      onChange={(e) => onChangeStockDelta(e.target.value)}
                      className="bg-[#090A0C] font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">Đơn giá bán (VND)</label>
                    <Input
                      type="number"
                      value={stockUnitPrice}
                      onChange={(e) => onChangeStockUnitPrice(e.target.value)}
                      className="bg-[#090A0C] font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 block">Ngưỡng cảnh báo thấp</label>
                    <Input
                      type="number"
                      value={stockLowThresh}
                      onChange={(e) => onChangeStockLowThresh(e.target.value)}
                      className="bg-[#090A0C] font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-300 block">Ghi chú phiếu kho</label>
                  <Input
                    value={stockNote}
                    onChange={(e) => onChangeStockNote(e.target.value)}
                    placeholder="VD: Nhập lô mới từ xưởng tháng 12"
                    className="bg-[#090A0C]"
                  />
                </div>

                <div
                  className={`rounded-lg border px-3 py-2 flex items-center justify-between ${
                    previewNewAvail < 0
                      ? 'bg-red-500/10 border-red-500/30 text-red-300'
                      : 'bg-[#0E8FA6]/10 border-[#0E8FA6]/30 text-[#38C6DF]'
                  }`}
                >
                  <span>Dự kiến sau cập nhật:</span>
                  <span className="font-mono font-semibold tabular-nums">
                    Tổng nhập {previewNewBase} · Khả dụng {previewNewAvail}
                  </span>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="secondary" onClick={onCloseStockModal} disabled={submittingStock}>
                  Hủy
                </Button>
                <Button type="button" onClick={onSubmitStockAdjust} disabled={submittingStock || previewNewAvail < 0}>
                  {submittingStock ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Lưu phiếu kho</span>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: PHIẾU ĐÓNG GÓI (PACKING SLIP) */}
      <Dialog open={!!slipOrder} onOpenChange={(open) => { if (!open) onCloseSlip() }}>
        <DialogContent className="max-w-lg packing-slip-print">
          {slipOrder && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between gap-2 pr-6">
                  <DialogTitle className="font-mono text-sm text-[#38C6DF]">
                    PHIẾU ĐÓNG GÓI · {slipOrder.order_code}
                  </DialogTitle>
                  {renderWarehouseStatusBadge(slipOrder.warehouse_status)}
                </div>
                <DialogDescription>
                  Kênh {CHANNEL_META[slipOrder.source_channel]?.label || slipOrder.source_channel} ·{' '}
                  Tạo lúc {new Date(slipOrder.created_at).toLocaleString('vi-VN')}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-2.5 space-y-1">
                    <p className="font-mono text-[10px] uppercase text-zinc-400">TỪ KHO XUẤT HÀNG</p>
                    <p className="font-semibold text-zinc-100">{warehouseInfo.warehouse_name}</p>
                    <p className="text-zinc-400">{warehouseInfo.address}</p>
                    <p className="font-mono text-zinc-300">{warehouseInfo.phone}</p>
                  </div>
                  <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-2.5 space-y-1">
                    <p className="font-mono text-[10px] uppercase text-zinc-400">ĐẾN NGƯỜI NHẬN</p>
                    <p className="font-semibold text-zinc-100">{slipOrder.shipping_name}</p>
                    <p className="font-mono text-[#38C6DF]">{slipOrder.shipping_phone}</p>
                    <p className="text-zinc-400">{formatAddressDisplay(slipOrder.shipping_address, slipOrder.shipping_city)}</p>
                    {cleanOrderNoteForDisplay(slipOrder.order_note) && (
                      <p className="text-[11px] text-amber-300 pt-1 border-t border-white/[0.06]">
                        Ghi chú đơn: {cleanOrderNoteForDisplay(slipOrder.order_note)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-lg bg-[#0D0E11] border border-white/[0.08] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-zinc-400">DANH SÁCH HÀNG SOẠN</span>
                    {slipOrder.tracking_code && (
                      <span className="font-mono text-[11px] font-semibold text-emerald-400">
                        Vận đơn: {slipOrder.tracking_code}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {(slipOrder.items || []).map((it, idx) => (
                      <div key={it.id || idx} className="py-1.5 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-[11px] font-semibold text-zinc-100">{it.sku}</span>
                          <p className="text-[11px] text-zinc-400">{it.name}</p>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#38C6DF] tabular-nums">×{it.quantity}</span>
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between font-medium">
                    <span className="text-zinc-400">Thu hộ (COD)</span>
                    <span className="font-mono text-sm font-bold text-white tabular-nums">
                      {Number(slipOrder.total_amount || 0).toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                </div>

                <div className="no-print grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400 block">Cân nặng đóng gói (gram)</label>
                    <Input
                      type="number"
                      min={1}
                      max={50000}
                      disabled={!canEditSlip}
                      value={slipWeight}
                      onChange={(e) => onChangeSlipWeight(e.target.value)}
                      className="bg-[#090A0C] font-mono disabled:opacity-60"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400 block">Ghi chú đóng gói</label>
                    <Input
                      disabled={!canEditSlip}
                      value={slipNote}
                      onChange={(e) => onChangeSlipNote(e.target.value)}
                      placeholder={canEditSlip ? 'VD: Bọc chống sốc 2 lớp' : 'Không có ghi chú'}
                      className="bg-[#090A0C] disabled:opacity-60"
                    />
                  </div>
                </div>

                {slipOrder.warehouse_status === 'pending_pick' && (
                  <div className="no-print rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                    <span>Đơn đang ở trạng thái Chờ soạn. Hãy bấm Bắt đầu soạn trước khi cân hàng &amp; lưu cân nặng.</span>
                    <Button
                      type="button"
                      size="xs"
                      variant="secondary"
                      disabled={updatingOrderId === slipOrder.order_id}
                      onClick={() => onAdvanceFromSlip(slipOrder, 'picking')}
                      className="shrink-0"
                    >
                      Bắt đầu soạn
                    </Button>
                  </div>
                )}

                {slipOrder.warehouse_status === 'handed_over' && (
                  <div className="no-print rounded-md border border-white/[0.08] bg-[#14161A] px-2.5 py-1.5 text-[11px] text-zinc-400">
                    Kiện hàng đã bàn giao ĐVVC - thông tin cân nặng đã khóa chỉ đọc (chỉ hỗ trợ xem &amp; in lại phiếu).
                  </div>
                )}

                {slipFeedback && (
                  <div
                    className={`no-print rounded-md border px-2.5 py-1.5 text-[11px] ${
                      slipFeedback.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    {slipFeedback.text}
                  </div>
                )}
              </div>

              <DialogFooter className="no-print">
                {canEditSlip && (
                  <Button type="button" variant="secondary" onClick={onSaveSlipMetadata} disabled={savingSlip}>
                    {savingSlip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Lưu cân nặng</span>
                  </Button>
                )}
                <Button type="button" onClick={() => printPackingSlipDocument(slipOrder, warehouseInfo, slipWeight, slipNote)}>
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>In phiếu đóng gói</span>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

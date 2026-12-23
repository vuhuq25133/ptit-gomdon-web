import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

export type PromotionRow = {
  id: number
  code: string
  name: string
  description: string | null
  promo_type: 'percent' | 'fixed' | 'bulk_tier'
  discount_value: number | string
  min_order_amount: number | string
  min_total_qty: number
  max_discount: number | string | null
  usage_limit: number | null
  used_count: number
  is_auto: boolean
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
  created_at: string
}

type PromotionDialogsProps = {
  formOpen: boolean
  editingRow: PromotionRow | null
  saving: boolean
  code: string
  name: string
  description: string
  promoType: 'percent' | 'fixed' | 'bulk_tier'
  discountValue: string
  minOrderAmount: string
  minTotalQty: string
  maxDiscount: string
  usageLimit: string
  endsAt: string
  onOpenChangeForm: (open: boolean) => void
  onChangeCode: (v: string) => void
  onChangeName: (v: string) => void
  onChangeDescription: (v: string) => void
  onChangePromoType: (v: 'percent' | 'fixed' | 'bulk_tier') => void
  onChangeDiscountValue: (v: string) => void
  onChangeMinOrderAmount: (v: string) => void
  onChangeMinTotalQty: (v: string) => void
  onChangeMaxDiscount: (v: string) => void
  onChangeUsageLimit: (v: string) => void
  onChangeEndsAt: (v: string) => void
  onSubmitForm: () => void
  deleteTarget: PromotionRow | null
  deleting: boolean
  onCloseDelete: () => void
  onConfirmDelete: () => void
}

export default function PromotionDialogs({
  formOpen,
  editingRow,
  saving,
  code,
  name,
  description,
  promoType,
  discountValue,
  minOrderAmount,
  minTotalQty,
  maxDiscount,
  usageLimit,
  endsAt,
  onOpenChangeForm,
  onChangeCode,
  onChangeName,
  onChangeDescription,
  onChangePromoType,
  onChangeDiscountValue,
  onChangeMinOrderAmount,
  onChangeMinTotalQty,
  onChangeMaxDiscount,
  onChangeUsageLimit,
  onChangeEndsAt,
  onSubmitForm,
  deleteTarget,
  deleting,
  onCloseDelete,
  onConfirmDelete
}: PromotionDialogsProps) {
  return (
    <>
      <Dialog open={formOpen} onOpenChange={onOpenChangeForm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingRow ? `Chỉnh sửa khuyến mãi · ${editingRow.code}` : 'Tạo chương trình khuyến mãi mới'}
            </DialogTitle>
            <DialogDescription>
              {editingRow
                ? 'Thay đổi có hiệu lực ngay cho các đơn mới (các đơn đã chốt trước đó giữ nguyên số tiền đã áp dụng).'
                : 'Mã khuyến mãi có hiệu lực ngay trên Web Storefront và khung chốt đơn của nhân viên.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Mã khuyến mãi *</label>
                <Input
                  value={code}
                  disabled={Boolean(editingRow)}
                  onChange={(e) => onChangeCode(e.target.value.toUpperCase())}
                  placeholder="VD: XMAS15"
                  className="bg-[#090A0C] font-mono uppercase disabled:opacity-60"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Loại khuyến mãi *</label>
                <Select
                  value={promoType}
                  disabled={Boolean(editingRow)}
                  onValueChange={(v) => onChangePromoType(v as 'percent' | 'fixed' | 'bulk_tier')}
                >
                  <SelectTrigger className="bg-[#090A0C]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Voucher giảm %</SelectItem>
                    <SelectItem value="fixed">Voucher giảm tiền mặt</SelectItem>
                    <SelectItem value="bulk_tier">Mua nhiều tự động (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-300 block">Tên chương trình *</label>
              <Input
                value={name}
                onChange={(e) => onChangeName(e.target.value)}
                placeholder="VD: Ưu đãi Giáng sinh giảm 15%"
                className="bg-[#090A0C]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-300 block">Mô tả ngắn</label>
              <Input
                value={description}
                onChange={(e) => onChangeDescription(e.target.value)}
                placeholder="Mô tả điều kiện hiển thị cho nhân viên & khách"
                className="bg-[#090A0C]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">
                  Mức giảm ({promoType === 'fixed' ? 'VND' : '% tối đa 50'}) *
                </label>
                <Input
                  type="number"
                  value={discountValue}
                  onChange={(e) => onChangeDiscountValue(e.target.value)}
                  className="bg-[#090A0C] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Giảm tối đa (VND, tùy chọn)</label>
                <Input
                  type="number"
                  value={maxDiscount}
                  onChange={(e) => onChangeMaxDiscount(e.target.value)}
                  placeholder="Để trống nếu không trần"
                  className="bg-[#090A0C] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Đơn tối thiểu (VND)</label>
                <Input
                  type="number"
                  value={minOrderAmount}
                  onChange={(e) => onChangeMinOrderAmount(e.target.value)}
                  className="bg-[#090A0C] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">SL tối thiểu (món)</label>
                <Input
                  type="number"
                  value={minTotalQty}
                  onChange={(e) => onChangeMinTotalQty(e.target.value)}
                  className="bg-[#090A0C] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Giới hạn lượt dùng</label>
                <Input
                  type="number"
                  value={usageLimit}
                  disabled={promoType === 'bulk_tier'}
                  onChange={(e) => onChangeUsageLimit(e.target.value)}
                  placeholder="Không giới hạn"
                  className="bg-[#090A0C] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Ngày hết hạn (tùy chọn)</label>
                <Input
                  type="date"
                  value={endsAt}
                  onChange={(e) => onChangeEndsAt(e.target.value)}
                  className="bg-[#090A0C] font-mono"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChangeForm(false)} disabled={saving}>
              Hủy
            </Button>
            <Button type="button" onClick={onSubmitForm} disabled={saving || !code.trim() || !name.trim()}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : editingRow ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{editingRow ? 'Lưu thay đổi' : 'Tạo khuyến mãi'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) onCloseDelete() }}>
        <DialogContent className="max-w-sm">
          {deleteTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Xác nhận xóa khuyến mãi</DialogTitle>
                <DialogDescription>
                  Mã <span className="font-mono text-[#38C6DF] font-semibold">{deleteTarget.code}</span> chưa phát sinh lượt sử dụng nên có thể xóa hẳn khỏi hệ thống.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="secondary" onClick={onCloseDelete} disabled={deleting}>
                  Quay lại
                </Button>
                <Button type="button" variant="destructive" onClick={onConfirmDelete} disabled={deleting}>
                  {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>Xóa mã này</span>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

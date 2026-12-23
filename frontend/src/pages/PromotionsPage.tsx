import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  X
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/providers/AuthProvider'

type PromotionRow = {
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

const PROMO_TYPE_LABEL: Record<string, string> = {
  bulk_tier: 'Mua nhiều giảm giá',
  percent: 'Giảm theo %',
  fixed: 'Giảm tiền mặt'
}

export default function PromotionsPage() {
  const { refreshSession } = useAuth()
  const [rows, setRows] = useState<PromotionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [toast, setToast] = useState<{ type: 'success' | 'warning'; text: string } | null>(null)

  // Modal tạo mới / chỉnh sửa chung
  const [formOpen, setFormOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<PromotionRow | null>(null)
  const [saving, setSaving] = useState(false)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [promoType, setPromoType] = useState<'percent' | 'fixed' | 'bulk_tier'>('percent')
  const [discountValue, setDiscountValue] = useState('10')
  const [minOrderAmount, setMinOrderAmount] = useState('0')
  const [minTotalQty, setMinTotalQty] = useState('1')
  const [maxDiscount, setMaxDiscount] = useState('150000')
  const [usageLimit, setUsageLimit] = useState('100')
  const [endsAt, setEndsAt] = useState('')

  // Modal xác nhận xóa cứng (chỉ áp dụng khi used_count === 0)
  const [deleteTarget, setDeleteTarget] = useState<PromotionRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchPromotions = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await fetch('/api/promotions')
      if (res.status === 401) {
        void refreshSession()
        return
      }
      const json = await res.json().catch(() => null)
      if (json?.success && Array.isArray(json.data)) {
        setRows(json.data)
      }
    } catch {
      // Giữ danh sách hiện tại nếu lỗi mạng tạm thời
    } finally {
      if (!silent) setLoading(false)
    }
  }, [refreshSession])

  useEffect(() => {
    void fetchPromotions(false)
  }, [fetchPromotions])

  const stats = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        active: acc.active + (r.is_active ? 1 : 0),
        autoBulk: acc.autoBulk + (r.is_auto ? 1 : 0),
        vouchers: acc.vouchers + (r.is_auto ? 0 : 1),
        totalUsed: acc.totalUsed + Number(r.used_count || 0)
      }),
      { active: 0, autoBulk: 0, vouchers: 0, totalUsed: 0 }
    )
  }, [rows])

  const handleToggleActive = async (row: PromotionRow) => {
    setTogglingId(row.id)
    setToast(null)
    try {
      const res = await fetch(`/api/promotions/${row.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !row.is_active })
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json?.success) {
        setToast({
          type: 'success',
          text: `${!row.is_active ? 'Đã kích hoạt' : 'Đã tạm dừng'} khuyến mãi ${row.code}.`
        })
        await fetchPromotions(true)
      } else {
        setToast({ type: 'warning', text: json?.error || 'Không thể thay đổi trạng thái khuyến mãi.' })
      }
    } catch {
      setToast({ type: 'warning', text: 'Lỗi kết nối khi cập nhật khuyến mãi.' })
    } finally {
      setTogglingId(null)
    }
  }

  const openCreateModal = () => {
    setEditingRow(null)
    setCode('')
    setName('')
    setDescription('')
    setPromoType('percent')
    setDiscountValue('10')
    setMinOrderAmount('0')
    setMinTotalQty('1')
    setMaxDiscount('150000')
    setUsageLimit('100')
    setEndsAt('')
    setFormOpen(true)
  }

  const openEditModal = (row: PromotionRow) => {
    setEditingRow(row)
    setCode(row.code)
    setName(row.name)
    setDescription(row.description || '')
    setPromoType(row.promo_type)
    setDiscountValue(String(Number(row.discount_value || 0)))
    setMinOrderAmount(String(Number(row.min_order_amount || 0)))
    setMinTotalQty(String(row.min_total_qty || 1))
    setMaxDiscount(row.max_discount !== null && row.max_discount !== undefined ? String(Number(row.max_discount)) : '')
    setUsageLimit(row.usage_limit !== null && row.usage_limit !== undefined ? String(row.usage_limit) : '')
    setEndsAt(row.ends_at ? new Date(row.ends_at).toISOString().slice(0, 10) : '')
    setFormOpen(true)
  }

  const handleSubmitForm = async () => {
    if (saving) return
    setSaving(true)
    setToast(null)
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        discount_value: Number(discountValue),
        min_order_amount: Number(minOrderAmount || 0),
        min_total_qty: Math.max(1, parseInt(minTotalQty || '1', 10) || 1),
        max_discount: maxDiscount.trim() ? Number(maxDiscount) : null,
        usage_limit: promoType === 'bulk_tier' ? null : (usageLimit.trim() ? parseInt(usageLimit, 10) : null),
        ends_at: endsAt ? new Date(endsAt).toISOString() : null
      }

      const isEdit = Boolean(editingRow)
      const url = isEdit ? `/api/promotions/${editingRow!.id}` : '/api/promotions'
      const method = isEdit ? 'PATCH' : 'POST'
      const body = isEdit
        ? payload
        : {
            ...payload,
            code: code.trim().toUpperCase(),
            promo_type: promoType,
            is_auto: promoType === 'bulk_tier',
            is_active: true
          }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json?.success) {
        setToast({
          type: 'success',
          text: isEdit
            ? `Đã cập nhật chương trình khuyến mãi ${editingRow!.code}.`
            : `Đã tạo chương trình khuyến mãi ${json.data?.code}.`
        })
        setFormOpen(false)
        setEditingRow(null)
        await fetchPromotions(true)
      } else {
        setToast({ type: 'warning', text: json?.error || 'Không thể lưu khuyến mãi.' })
      }
    } catch {
      setToast({ type: 'warning', text: 'Lỗi kết nối máy chủ khi lưu khuyến mãi.' })
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setToast(null)
    try {
      const res = await fetch(`/api/promotions/${deleteTarget.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json?.success) {
        setToast({ type: 'success', text: `Đã xóa mã khuyến mãi ${deleteTarget.code}.` })
        setDeleteTarget(null)
        await fetchPromotions(true)
      } else {
        setToast({ type: 'warning', text: json?.error || 'Không thể xóa mã khuyến mãi.' })
        setDeleteTarget(null)
      }
    } catch {
      setToast({ type: 'warning', text: 'Lỗi kết nối máy chủ khi xóa khuyến mãi.' })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="flex flex-col h-full w-full bg-background text-foreground overflow-y-auto p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-white/[0.08] rounded-xl px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#17191D] border border-white/[0.08] flex items-center justify-center">
            <Tag className="w-4 h-4 text-[#38C6DF]" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-zinc-100">
              QUẢN LÝ CHƯƠNG TRÌNH KHUYẾN MÃI &amp; VOUCHER
            </h1>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Áp dụng đồng bộ cho Web Storefront và phiếu chốt đơn kênh Facebook / Zalo (trần giảm tối đa 50%)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => void fetchPromotions(false)}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38C6DF]' : ''}`} strokeWidth={1.75} />
            <span>Làm mới</span>
          </Button>
          <Button type="button" size="sm" onClick={openCreateModal}>
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Tạo khuyến mãi</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.75} />ĐANG HOẠT ĐỘNG
            </CardTitle>
            <span className="font-mono text-[10px] text-zinc-500">{rows.length} chương trình</span>
          </CardHeader>
          <CardContent>
            <span className="font-display text-2xl font-bold text-emerald-400 tabular-nums">{stats.active}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#38C6DF]" strokeWidth={1.75} />MUA NHIỀU TỰ ĐỘNG
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="font-display text-2xl font-bold text-[#38C6DF] tabular-nums">{stats.autoBulk}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.75} />MÃ VOUCHER NHẬP TAY
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="font-display text-2xl font-bold text-white tabular-nums">{stats.vouchers}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />TỔNG LƯỢT ĐÃ DÙNG
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="font-display text-2xl font-bold text-white tabular-nums">{stats.totalUsed}</span>
          </CardContent>
        </Card>
      </div>

      {toast && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
          }`}
        >
          <span>{toast.text}</span>
          <Button type="button" variant="ghost" size="icon-xs" onClick={() => setToast(null)}>
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      )}

      <Card className="flex-1 overflow-hidden flex flex-col min-h-[300px]">
        <div className="flex-1 overflow-auto">
          {loading && rows.length === 0 ? (
            <div className="p-4 space-y-2.5">
              {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">Chưa có chương trình khuyến mãi nào.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Mã &amp; Tên chương trình</TableHead>
                  <TableHead>Loại áp dụng</TableHead>
                  <TableHead className="text-right">Mức giảm</TableHead>
                  <TableHead>Điều kiện</TableHead>
                  <TableHead className="text-right">Lượt dùng</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const val = Number(r.discount_value || 0)
                  const minAmt = Number(r.min_order_amount || 0)
                  const maxDisc = r.max_discount ? Number(r.max_discount) : null
                  const canHardDelete = Number(r.used_count || 0) === 0
                  return (
                    <TableRow key={r.id}>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#38C6DF]">{r.code}</span>
                          {r.is_auto && (
                            <Badge variant="teal" className="text-[9.5px] py-0 px-1.5">Tự động</Badge>
                          )}
                        </div>
                        <p className="text-xs text-zinc-200 mt-0.5">{r.name}</p>
                        {r.description && <p className="text-[10.5px] text-zinc-500">{r.description}</p>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="secondary" className="text-[10.5px]">
                          {PROMO_TYPE_LABEL[r.promo_type] || r.promo_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-emerald-400">
                          {r.promo_type === 'fixed' ? `-${val.toLocaleString('vi-VN')} đ` : `-${val}%`}
                        </p>
                        {maxDisc && (
                          <p className="text-[10px] text-zinc-500">Tối đa {maxDisc.toLocaleString('vi-VN')} đ</p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-zinc-300">
                        {r.min_total_qty > 1 && <p>Từ {r.min_total_qty} sản phẩm</p>}
                        {minAmt > 0 && <p>Đơn tối thiểu {minAmt.toLocaleString('vi-VN')} đ</p>}
                        {r.min_total_qty <= 1 && minAmt <= 0 && <span className="text-zinc-500">Không yêu cầu</span>}
                        {r.ends_at && (
                          <p className="font-mono text-[10px] text-zinc-500 mt-0.5">
                            Hạn: {new Date(r.ends_at).toLocaleDateString('vi-VN')}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className="text-zinc-100">{r.used_count}</span>
                        <span className="text-zinc-500"> / {r.usage_limit ?? '∞'}</span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={r.is_active ? 'emerald' : 'secondary'}>
                          {r.is_active ? 'Đang chạy' : 'Tạm dừng'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => openEditModal(r)}
                            title="Chỉnh sửa thông tin khuyến mãi"
                          >
                            <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Sửa</span>
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant={r.is_active ? 'secondary' : 'default'}
                            disabled={togglingId === r.id}
                            onClick={() => void handleToggleActive(r)}
                          >
                            {togglingId === r.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : r.is_active ? (
                              <PauseCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                            ) : (
                              <PlayCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                            )}
                            <span>{r.is_active ? 'Tạm dừng' : 'Kích hoạt'}</span>
                          </Button>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            disabled={!canHardDelete}
                            onClick={() => setDeleteTarget(r)}
                            className="text-zinc-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-35"
                            title={
                              canHardDelete
                                ? 'Xóa mã khuyến mãi này (chưa có lượt sử dụng)'
                                : `Đã có ${r.used_count} lượt dùng - chỉ được Tạm dừng để bảo toàn lịch sử đối soát`
                            }
                            aria-label={`Xóa mã ${r.code}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>

      {/* DIALOG TẠO MỚI / CHỈNH SỬA KHUYẾN MÃI */}
      <Dialog open={formOpen} onOpenChange={(open) => { setFormOpen(open); if (!open) setEditingRow(null) }}>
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
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="VD: XMAS15"
                  className="bg-[#090A0C] font-mono uppercase disabled:opacity-60"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Loại khuyến mãi *</label>
                <Select
                  value={promoType}
                  disabled={Boolean(editingRow)}
                  onValueChange={(v) => setPromoType(v as 'percent' | 'fixed' | 'bulk_tier')}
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
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Ưu đãi Giáng sinh giảm 15%"
                className="bg-[#090A0C]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-300 block">Mô tả ngắn</label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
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
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="bg-[#090A0C] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Giảm tối đa (VND, tùy chọn)</label>
                <Input
                  type="number"
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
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
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                  className="bg-[#090A0C] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">SL tối thiểu (món)</label>
                <Input
                  type="number"
                  value={minTotalQty}
                  onChange={(e) => setMinTotalQty(e.target.value)}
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
                  onChange={(e) => setUsageLimit(e.target.value)}
                  placeholder="Không giới hạn"
                  className="bg-[#090A0C] font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 block">Ngày hết hạn (tùy chọn)</label>
                <Input
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="bg-[#090A0C] font-mono"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Hủy
            </Button>
            <Button type="button" onClick={() => void handleSubmitForm()} disabled={saving || !code.trim() || !name.trim()}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : editingRow ? <Pencil className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{editingRow ? 'Lưu thay đổi' : 'Tạo khuyến mãi'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG XÁC NHẬN XÓA MÃ KHUYẾN MÃI */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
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
                <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                  Quay lại
                </Button>
                <Button type="button" variant="destructive" onClick={() => void handleConfirmDelete()} disabled={deleting}>
                  {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>Xóa mã này</span>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Info,
  Loader2,
  Package,
  Pencil,
  Search,
  Truck,
  XCircle
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/providers/AuthProvider'
import type { ConversationItem } from '@/components/conversation-list/ConversationList'
import {
  ConflictBanner,
  ConsultationContextPanel,
  SlotProgressBar,
  type SlotStatus
} from '../SlotContextView'
import OrderShippingForm from './OrderShippingForm'
import OrderItemsCard from './OrderItemsCard'
import OrderFooterActions from './OrderFooterActions'
import {
  VIETNAM_PROVINCES_34,
  type CatalogSkuOption,
  type OrderDetail,
  type OrderItem
} from './orderPanelTypes'
import { useOrderPanel } from './useOrderPanel'

export { VIETNAM_PROVINCES_34, type OrderItem, type OrderDetail, type CatalogSkuOption }

type Props = {
  customerId: number | null
  activeConversation?: ConversationItem | null
  onOrderStatusChange?: (newStatus: ConversationItem['order_status']) => void
  onCustomerSync?: (newCustomerId: number | null, newPhone?: string) => void
}

export default function OrderPanel({ customerId, activeConversation, onOrderStatusChange, onCustomerSync }: Props) {
  const { canManageWarehouse } = useAuth()
  const state = useOrderPanel({ customerId, activeConversation, onOrderStatusChange, onCustomerSync })
  const { order, draftContext, loading } = state

  const hasPendingConsultation = Boolean(
    draftContext && (draftContext.items?.length || draftContext.shipping_address || draftContext.pending_size || draftContext.pending_qty || draftContext.inquired_items?.length)
  )
  if (!order && hasPendingConsultation && draftContext) {
    return <ConsultationContextPanel ctx={draftContext} customerName={activeConversation?.customer_name} />
  }
  if (!customerId) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-card text-zinc-400 p-6 text-center">
        <div className="w-11 h-11 rounded-xl bg-[#17191D] border border-white/[0.08] flex items-center justify-center mb-3">
          <ClipboardList className="w-5 h-5 text-zinc-500" strokeWidth={1.5} />
        </div>
        <h3 className="text-sm font-medium text-zinc-200 mb-1">Chưa có thông tin đơn hàng</h3>
        <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
          Khách hàng <span className="text-zinc-100 font-medium">{activeConversation?.customer_name || 'này'}</span> chưa để lại Số điện thoại.
        </p>
        <div className="mt-4 p-3 rounded-lg bg-[#17191D] border border-white/[0.08] text-zinc-400 text-[11px] text-left flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-[#38C6DF] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>Nhắn tin hỏi số điện thoại khách ở khung chat. Khi khách gửi SĐT, hệ thống sẽ tự động điền thông tin và tạo đơn nháp tại đây.</span>
        </div>
      </div>
    )
  }
  if (loading) {
    return (
      <div className="p-3.5 space-y-3 bg-card h-full">
        <div className="flex items-center justify-between"><Skeleton className="h-4 w-32" /><Skeleton className="h-5 w-20" /></div>
        <Separator /><Skeleton className="h-44 w-full rounded-lg" /><Skeleton className="h-36 w-full rounded-lg" />
      </div>
    )
  }
  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-card text-zinc-500 p-6 text-center gap-2.5">
        <div className="w-10 h-10 rounded-xl bg-[#17191D] border border-white/[0.08] flex items-center justify-center">
          <Search className="w-4 h-4 text-zinc-500" strokeWidth={1.5} />
        </div>
        <p className="text-xs">Không tìm thấy đơn nháp nào cho khách hàng này.</p>
      </div>
    )
  }

  const isDraft = order.status === 'draft'
  const isProcessing = order.status === 'processing'
  const isDispatching = order.status === 'dispatching'
  const isPushedVietship = ['pushed_to_vietship', 'packed', 'shipping', 'delivered'].includes(order.status)

  const draftSlots: SlotStatus = {
    phone: state.shippingPhone.trim().length >= 9,
    address: Boolean(state.shippingAddress.trim()) && !state.shippingAddress.toLowerCase().includes('chưa rõ'),
    product: state.items.length > 0 && !state.items.every((it) => (it.name || '').includes('Gợi ý mặc định')),
    size: state.items.length > 0 && !state.items.some((it) => (it.name || '').includes('Chưa chọn size') || (it.name || '').includes('Gợi ý mặc định')) && !(draftContext?.items || []).some((it) => !it.size),
    completed: 0, total: 4
  }
  draftSlots.completed = [draftSlots.phone, draftSlots.address, draftSlots.product, draftSlots.size].filter(Boolean).length

  return (
    <div className="flex flex-col h-full bg-card text-foreground overflow-y-auto">
      <div className="px-3.5 py-3 border-b border-white/[0.08] bg-card sticky top-0 z-10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={1.75} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-200">PHIẾU ĐƠN HÀNG</h2>
                {state.isModified && (
                  <Badge variant="teal" className="font-sans px-1.5 py-0 text-[10px]">
                    <Pencil className="w-2.5 h-2.5" strokeWidth={2} />Đang sửa
                  </Badge>
                )}
              </div>
              <p className="font-mono text-[10.5px] text-zinc-500 truncate mt-0.5">{order.order_code}</p>
            </div>
          </div>

          {isDraft ? (
            <Badge variant="amber" className="uppercase tracking-wider shrink-0"><Clock className="w-3 h-3" strokeWidth={2} />ĐƠN NHÁP</Badge>
          ) : order.status === 'packed' ? (
            <Badge variant="emerald" className="uppercase tracking-wider shrink-0"><Package className="w-3 h-3" strokeWidth={1.75} />ĐÃ ĐÓNG GÓI</Badge>
          ) : order.status === 'shipping' ? (
            <Badge variant="teal" className="uppercase tracking-wider shrink-0"><Truck className="w-3 h-3" strokeWidth={1.75} />ĐANG GIAO</Badge>
          ) : order.status === 'delivered' ? (
            <Badge variant="emerald" className="uppercase tracking-wider shrink-0"><CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />ĐÃ GIAO</Badge>
          ) : order.status === 'returned' ? (
            <Badge variant="destructive" className="uppercase tracking-wider shrink-0"><XCircle className="w-3 h-3" strokeWidth={1.75} />HOÀN HÀNG</Badge>
          ) : isPushedVietship ? (
            <Badge variant="emerald" className="uppercase tracking-wider shrink-0"><Truck className="w-3 h-3" strokeWidth={1.75} />VIETSHIP</Badge>
          ) : isProcessing ? (
            <Badge variant="teal" className="uppercase tracking-wider shrink-0"><Clock className="w-3 h-3" strokeWidth={1.75} />CHỜ GOM ĐỢT</Badge>
          ) : isDispatching ? (
            <Badge variant="teal" className="uppercase tracking-wider shrink-0"><Loader2 className="w-3 h-3 animate-spin" strokeWidth={2} />ĐANG ĐẨY ĐỢT</Badge>
          ) : (
            <Badge variant="secondary" className="uppercase shrink-0">{order.status}</Badge>
          )}
        </div>
      </div>

      {isDraft && <SlotProgressBar slots={draftSlots} />}
      {isDraft && draftContext?.conflicts && draftContext.conflicts.length > 0 && (
        <ConflictBanner
          conflicts={draftContext.conflicts}
          applyingField={state.applyingConflict}
          onApply={(c) => state.handleResolveConflict(c, false)}
          onDismiss={(c) => state.handleResolveConflict(c, true)}
        />
      )}
      {state.successToast && (
        <div className="mx-3 mt-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} /><span>{state.successToast}</span>
        </div>
      )}
      {state.warningToast && (
        <div className="mx-3 mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} /><span>{state.warningToast}</span>
        </div>
      )}

      <div className="p-3 space-y-3 flex-1">
        <OrderShippingForm
          isDraft={isDraft}
          sourceChannel={order.source_channel || activeConversation?.channel}
          vietshipOrderId={order.vietship_order_id}
          trackingCode={order.tracking_code}
          copiedTracking={state.copiedTracking}
          onCopyTracking={state.handleCopyTracking}
          shippingName={state.shippingName}
          shippingPhone={state.shippingPhone}
          shippingAddress={state.shippingAddress}
          shippingCity={state.shippingCity}
          onChangeName={state.setShippingName}
          onChangePhone={state.setShippingPhone}
          onChangeAddress={state.setShippingAddress}
          onChangeCity={state.setShippingCity}
        />

        <OrderItemsCard
          isDraft={isDraft}
          isModified={state.isModified}
          items={state.items}
          skuOptions={state.skuOptions}
          overflowBySku={state.stockAnalysis.overflowBySku}
          availableBySku={state.stockAnalysis.availableBySku}
          note={state.note}
          subtotal={state.subtotal}
          discountAmount={state.discountAmount}
          orderPromotionCode={order.promotion_code}
          pricingPreview={state.pricingPreview}
          voucherInput={state.voucherInput}
          appliedVoucherCode={state.appliedVoucherCode}
          voucherError={state.voucherError}
          applyingVoucher={state.applyingVoucher}
          availableVouchers={state.availableVouchers}
          shippingFee={state.shippingFee}
          totalCod={state.totalCod}
          onAddItem={state.handleAddItem}
          onRemoveItem={state.handleRemoveItem}
          onSkuChange={state.handleSkuChange}
          onUpdateQty={state.updateQuantity}
          onChangeNote={state.setNote}
          onChangeVoucherInput={state.setVoucherInput}
          onApplyVoucher={state.handleApplyVoucher}
          onRemoveVoucher={state.handleRemoveVoucher}
          onRefreshCatalog={state.refreshCatalog}
        />
      </div>

      <OrderFooterActions
        order={order}
        shippingName={state.shippingName}
        totalCod={state.totalCod}
        isDraft={isDraft}
        isProcessing={isProcessing}
        isDispatching={isDispatching}
        isPushedVietship={isPushedVietship}
        canExpressPush={canManageWarehouse}
        isModified={state.isModified}
        hasStockOverflow={state.stockAnalysis.hasOverflow}
        savingDraft={state.savingDraft}
        confirming={state.confirming}
        cancelling={state.cancelling}
        retryingSync={state.retryingSync}
        cancelDialogOpen={state.cancelDialogOpen}
        onSetCancelDialogOpen={state.setCancelDialogOpen}
        onSaveDraft={state.handleSaveDraft}
        onConfirmOrder={state.handleConfirmOrder}
        onCancelOrder={state.handleCancelOrder}
        onExpressPush={state.handleExpressPush}
      />
    </div>
  )
}

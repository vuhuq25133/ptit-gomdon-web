import { MapPin, Truck, Copy, Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MessengerIcon, ZaloIcon } from '@/components/ui/ChannelIcon'
import { VIETNAM_PROVINCES_34 } from './orderPanelTypes'

type Props = {
  isDraft: boolean
  sourceChannel?: string
  vietshipOrderId?: string | null
  trackingCode?: string | null
  copiedTracking: boolean
  onCopyTracking: (code: string) => void
  shippingName: string
  shippingPhone: string
  shippingAddress: string
  shippingCity: string
  onChangeName: (v: string) => void
  onChangePhone: (v: string) => void
  onChangeAddress: (v: string) => void
  onChangeCity: (v: string) => void
}

export default function OrderShippingForm({
  isDraft,
  sourceChannel,
  vietshipOrderId,
  trackingCode,
  copiedTracking,
  onCopyTracking,
  shippingName,
  shippingPhone,
  shippingAddress,
  shippingCity,
  onChangeName,
  onChangePhone,
  onChangeAddress,
  onChangeCity
}: Props) {
  const cleanCityValid = shippingCity && !shippingCity.toLowerCase().includes('chưa rõ')

  return (
    <>
      {(vietshipOrderId || trackingCode) && (
        <div className="p-3 rounded-lg bg-[#0E1916] border border-emerald-500/25 space-y-1.5 text-xs">
          <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300 uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" strokeWidth={1.75} />
              ĐỒNG BỘ VIETSHIP
            </span>
            <span className="text-emerald-200">{vietshipOrderId}</span>
          </div>
          {trackingCode && (
            <div className="flex items-center justify-between pt-1.5 border-t border-emerald-500/15 gap-2">
              <span className="text-[11px] text-zinc-400">Mã vận đơn:</span>
              <div className="flex items-center gap-1">
                <span className="font-mono font-semibold text-zinc-100 bg-[#17191D] border border-white/[0.12] px-2 py-0.5 rounded text-[11px]">
                  {trackingCode}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => onCopyTracking(trackingCode)}
                      aria-label="Sao chép mã vận đơn"
                    >
                      {copiedTracking ? (
                        <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} />
                      ) : (
                        <Copy className="w-3 h-3" strokeWidth={1.75} />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{copiedTracking ? 'Đã sao chép' : 'Sao chép mã vận đơn'}</TooltipContent>
                </Tooltip>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-[#0D0E11] rounded-lg p-3 border border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
            <MapPin className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
            <span>THÔNG TIN GIAO HÀNG</span>
          </div>
          {sourceChannel === 'zalo' ? (
            <span className="inline-flex items-center justify-center h-5 px-1.5 rounded bg-[#17191D] border border-white/[0.10]" title="Kênh Zalo">
              <ZaloIcon className="h-3 w-auto text-[#0068FF]" />
            </span>
          ) : sourceChannel === 'landing_page' ? (
            <Badge variant="secondary" className="uppercase tracking-wider">Landing</Badge>
          ) : (
            <span className="inline-flex items-center justify-center h-5 px-1.5 rounded bg-[#17191D] border border-white/[0.10]" title="Kênh Facebook Messenger">
              <MessengerIcon className="w-3.5 h-3.5 text-[#0084FF]" />
            </span>
          )}
        </div>

        <div className="space-y-2 text-xs">
          <div>
            <label className="block text-[10.5px] text-zinc-400 mb-1">Họ tên người nhận</label>
            <Input
              type="text"
              value={shippingName}
              disabled={!isDraft}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Nhập họ tên người nhận..."
            />
          </div>

          <div>
            <label className="block text-[10.5px] text-zinc-400 mb-1">Số điện thoại nhận hàng</label>
            <Input
              type="text"
              value={shippingPhone}
              disabled={!isDraft}
              onChange={(e) => onChangePhone(e.target.value)}
              placeholder="Nhập SĐT nhận hàng (10 số)..."
              className="font-mono font-semibold text-[#38C6DF]"
            />
          </div>

          <div>
            <label className="block text-[10.5px] text-zinc-400 mb-1">Địa chỉ chi tiết</label>
            <Textarea
              rows={2}
              value={shippingAddress}
              disabled={!isDraft}
              onChange={(e) => onChangeAddress(e.target.value)}
              placeholder="Số nhà, đường, phường/xã..."
              className="resize-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[10.5px] text-zinc-400">Tỉnh / Thành phố</label>
              {cleanCityValid && (
                <span className="font-mono text-[9.5px] text-emerald-400">Đã nhận diện</span>
              )}
            </div>
            <Select
              value={cleanCityValid ? shippingCity : undefined}
              disabled={!isDraft}
              onValueChange={onChangeCity}
            >
              <SelectTrigger>
                <SelectValue placeholder="Chọn Tỉnh / Thành phố" />
              </SelectTrigger>
              <SelectContent>
                {cleanCityValid && !VIETNAM_PROVINCES_34.includes(shippingCity) && (
                  <SelectItem value={shippingCity}>{shippingCity}</SelectItem>
                )}
                {VIETNAM_PROVINCES_34.map((prov) => (
                  <SelectItem key={prov} value={prov}>{prov}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    </>
  )
}

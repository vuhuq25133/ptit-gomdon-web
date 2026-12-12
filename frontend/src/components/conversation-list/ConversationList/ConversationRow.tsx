import { ArrowUpRight, CheckCircle2, Clock, Loader2, Package, Phone, Truck, XCircle } from 'lucide-react'
import { MessengerIcon, ZaloIcon } from '@/components/ui/ChannelIcon'

export type ConversationItem = {
  id: number
  channel: string
  channel_conversation_id: string
  customer_id: number | null
  customer_name: string
  customer_avatar: string
  customer_phone: string | null
  inbox_link: string
  last_message_id?: number | null
  last_message_sender?: string | null
  last_message: string | null
  last_message_at: string | null
  order_id: number | null
  order_code: string | null
  order_status:
    | 'draft'
    | 'processing'
    | 'dispatching'
    | 'pushed_to_vietship'
    | 'packed'
    | 'shipping'
    | 'delivered'
    | 'returned'
    | 'cancelled'
    | null
  total_amount: string | number | null
}

type ConversationRowProps = {
  item: ConversationItem
  isSelected: boolean
  isUnread?: boolean
  onSelect: () => void
}

function formatTime(isoString: string | null): string {
  if (!isoString) return ''
  const d = new Date(isoString)
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000)
  if (diffMin < 1) return 'now'
  if (diffMin < 60) return `${diffMin}m`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `${diffHours}h`
  return `${d.getDate()}/${d.getMonth() + 1}`
}

function renderOrderStatus(status: ConversationItem['order_status']) {
  switch (status) {
    case 'draft':
      return <span className="inline-flex items-center gap-1 text-amber-300 font-medium"><Clock className="w-3 h-3 text-amber-400 shrink-0" strokeWidth={2} />Đơn nháp</span>
    case 'processing':
      return <span className="inline-flex items-center gap-1 text-[#38C6DF] font-medium"><Clock className="w-3 h-3 text-[#38C6DF] shrink-0" strokeWidth={2} />Chờ gom đợt</span>
    case 'dispatching':
      return <span className="inline-flex items-center gap-1 text-[#38C6DF] font-medium"><Loader2 className="w-3 h-3 text-[#38C6DF] shrink-0 animate-spin" strokeWidth={2} />Đang đẩy đợt</span>
    case 'pushed_to_vietship':
      return <span className="inline-flex items-center gap-1 text-emerald-300 font-medium"><Truck className="w-3 h-3 text-emerald-400 shrink-0" strokeWidth={2} />Đã đẩy VietShip</span>
    case 'packed':
      return <span className="inline-flex items-center gap-1 text-emerald-300 font-medium"><Package className="w-3 h-3 text-emerald-400 shrink-0" strokeWidth={2} />Đã đóng gói</span>
    case 'shipping':
      return <span className="inline-flex items-center gap-1 text-[#38C6DF] font-medium"><Truck className="w-3 h-3 text-[#38C6DF] shrink-0" strokeWidth={2} />Đang giao hàng</span>
    case 'delivered':
      return <span className="inline-flex items-center gap-1 text-emerald-300 font-medium"><CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" strokeWidth={2} />Đã giao</span>
    case 'returned':
      return <span className="inline-flex items-center gap-1 text-red-300 font-medium"><XCircle className="w-3 h-3 text-red-400 shrink-0" strokeWidth={2} />Hoàn hàng</span>
    default:
      return <span className="text-zinc-500">Chưa có đơn</span>
  }
}

export default function ConversationRow({ item, isSelected, isUnread = false, onSelect }: ConversationRowProps) {
  return (
    <div
      onClick={onSelect}
      className={`relative px-2.5 py-2.5 rounded-lg cursor-pointer transition-colors group border ${
        isSelected
          ? 'bg-[#17191D] border-[#0E8FA6]/45'
          : 'bg-transparent border-transparent hover:bg-[#15171B] hover:border-white/[0.06]'
      }`}
    >
      {isSelected && <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-r bg-[#0E8FA6]" />}

      <div className="flex items-start gap-2.5">
        <div className="relative shrink-0">
          <img
            src={item.customer_avatar}
            alt={item.customer_name}
            className="w-9 h-9 rounded-full object-cover border border-white/[0.12] bg-[#17191D]"
            onError={(e) => {
              ;(e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${item.channel_conversation_id}`
            }}
          />
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-[19px] h-[19px] rounded-full text-white flex items-center justify-center ring-2 ring-[#111215] ${
              item.channel === 'zalo' ? 'bg-[#0068FF]' : 'bg-[#0084FF]'
            }`}
            title={item.channel === 'zalo' ? 'Kênh Zalo' : 'Kênh Facebook Messenger'}
          >
            {item.channel === 'zalo' ? (
              <ZaloIcon className="w-3.5 h-auto text-white" />
            ) : (
              <MessengerIcon className="w-3 h-3 text-white" />
            )}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <h3 className={`text-[12.5px] font-medium truncate ${isSelected ? 'text-white' : 'text-zinc-200'}`}>
              {item.customer_name}
            </h3>
            <span className="font-mono text-[10px] text-zinc-500 shrink-0 tabular-nums">
              {formatTime(item.last_message_at)}
            </span>
          </div>

          {item.customer_phone && (
            <div className="flex items-center gap-1 mt-0.5 font-mono text-[10.5px] text-[#38C6DF]">
              <Phone className="w-2.5 h-2.5 shrink-0 opacity-80" strokeWidth={1.75} />
              <span className="truncate">{item.customer_phone}</span>
            </div>
          )}

          <p className={`text-[11.5px] truncate mt-0.5 ${isUnread ? 'text-white font-medium' : 'text-zinc-400'}`}>
            {item.last_message || 'Chưa có nội dung tin nhắn'}
          </p>

          <div className="flex items-center justify-between mt-1.5 text-[10px]">
            {renderOrderStatus(item.order_status)}

            {item.inbox_link && (
              <a
                href={item.inbox_link}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="opacity-0 group-hover:opacity-100 text-[10px] font-mono text-zinc-400 hover:text-[#38C6DF] inline-flex items-center gap-0.5 transition-opacity"
                title={item.channel === 'zalo' ? 'Mở trong Zalo Web' : 'Mở trong Meta Business Suite'}
              >
                <span>{item.channel === 'zalo' ? 'Zalo' : 'Meta'}</span>
                <ArrowUpRight className="w-3 h-3" strokeWidth={1.75} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

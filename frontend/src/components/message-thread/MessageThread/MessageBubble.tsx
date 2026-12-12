import { FileCheck2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export type ChatMessage = {
  id: number
  conversation_id: number
  sender_type: 'customer' | 'shop'
  content: string
  has_extracted_order?: boolean
  created_at: string
}

type MessageBubbleProps = {
  message: ChatMessage
  showDateDivider: boolean
  showAvatar: boolean
  avatarUrl: string
  fallbackAvatarUrl: string
}

function formatDateHeading(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)

  if (d.toDateString() === today.toDateString()) return 'Hôm nay'
  if (d.toDateString() === yesterday.toDateString()) return 'Hôm qua'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function MessageBubble({
  message,
  showDateDivider,
  showAvatar,
  avatarUrl,
  fallbackAvatarUrl
}: MessageBubbleProps) {
  const isCustomer = message.sender_type === 'customer'

  return (
    <div className="space-y-2.5">
      {showDateDivider && (
        <div className="flex items-center justify-center py-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#111215] border border-white/[0.08] font-mono text-[10px] text-zinc-500">
            {formatDateHeading(message.created_at)}
          </span>
        </div>
      )}

      <div className={`flex items-end gap-2.5 ${isCustomer ? 'justify-start' : 'justify-end'}`}>
        {isCustomer && (
          <div className="w-7 shrink-0">
            {showAvatar && (
              <img
                src={avatarUrl}
                alt="avatar"
                onError={(e) => {
                  ;(e.target as HTMLImageElement).src = fallbackAvatarUrl
                }}
                className="w-7 h-7 rounded-full object-cover border border-white/[0.10] bg-[#17191D]"
              />
            )}
          </div>
        )}

        <div
          className={`max-w-[76%] rounded-xl px-3.5 py-2.5 text-[12.5px] leading-relaxed border ${
            isCustomer
              ? message.has_extracted_order
                ? 'bg-[#121518] text-zinc-100 rounded-bl-sm border-[#0E8FA6]/55'
                : 'bg-[#14161A] text-zinc-100 rounded-bl-sm border-white/[0.08]'
              : 'bg-[#0C7C91] text-white rounded-br-sm border-[#14A6C0]/30'
          }`}
        >
          <p className="whitespace-pre-wrap break-words">{message.content}</p>

          <div
            className={`flex items-center gap-2 mt-1.5 font-mono text-[10px] tabular-nums ${
              isCustomer ? 'text-zinc-500' : 'text-white/75'
            }`}
          >
            <span>
              {new Date(message.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
            {message.has_extracted_order && (
              <Badge variant="teal" className="font-sans px-1.5 py-0 text-[10px]">
                <FileCheck2 className="w-3 h-3" strokeWidth={1.75} />
                Đã trích xuất đơn
              </Badge>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

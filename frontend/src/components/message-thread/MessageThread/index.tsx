import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, MessageSquare, Phone, SendHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MessengerIcon, ZaloIcon } from '@/components/ui/ChannelIcon'
import type { ConversationItem } from '@/components/conversation-list/ConversationList'
import { loadCachedMessages, saveCachedMessages } from '@/utils/realtimeCache'
import MessageBubble, { type ChatMessage } from './MessageBubble'

export type { ChatMessage }

type Props = {
  conversationId: number | null
  activeConversation?: ConversationItem | null
}

export default function MessageThread({ conversationId, activeConversation }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState<boolean>(false)
  const [inputText, setInputText] = useState<string>('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const prevConvIdRef = useRef<number | null>(null)
  const prevMsgCountRef = useRef<number>(0)

  const fetchMessages = async (silent = false) => {
    if (!conversationId) return
    if (!silent) {
      const cached = loadCachedMessages(conversationId)
      if (cached.length > 0) setMessages(cached)
      else setLoading(true)
    }
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`)
      if (res.ok) {
        const json = await res.json()
        if (json.success && Array.isArray(json.data)) {
          setMessages(json.data)
          saveCachedMessages(conversationId, json.data)
          return
        }
      }
    } catch {
      if (!silent) setMessages(loadCachedMessages(conversationId))
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    fetchMessages(false)
    const interval = setInterval(() => fetchMessages(true), 3000)
    return () => clearInterval(interval)
  }, [conversationId])

  useEffect(() => {
    const isNewConv = prevConvIdRef.current !== conversationId
    const hasNewMsg = messages.length > prevMsgCountRef.current
    prevConvIdRef.current = conversationId
    prevMsgCountRef.current = messages.length

    if ((isNewConv || hasNewMsg) && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, conversationId])

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim() || !conversationId) return

    const textToSend = inputText.trim()
    setInputText('')

    const tempMsg: ChatMessage = {
      id: Date.now(),
      conversation_id: conversationId,
      sender_type: 'shop',
      content: textToSend,
      created_at: new Date().toISOString()
    }
    setMessages((prev) => {
      const next = [...prev, tempMsg]
      saveCachedMessages(conversationId, next)
      return next
    })

    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: textToSend })
      })
      const json = await res.json()
      if (json.success && json.data) {
        setMessages((prev) => {
          const next = prev.map((m) => (m.id === tempMsg.id ? json.data : m))
          saveCachedMessages(conversationId, next)
          return next
        })
      }
    } catch (err) {
      console.warn('Lỗi gửi tin nhắn qua server:', err)
    }
  }

  if (!conversationId) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-background text-zinc-500 gap-3 p-6">
        <div className="w-11 h-11 rounded-xl bg-card border border-white/[0.08] flex items-center justify-center">
          <MessageSquare className="w-5 h-5 text-zinc-500" strokeWidth={1.5} />
        </div>
        <p className="text-xs text-zinc-400">Chọn một cuộc hội thoại bên trái để bắt đầu xử lý</p>
      </div>
    )
  }

  const isZalo = activeConversation?.channel === 'zalo'
  const fallbackAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${activeConversation?.channel_conversation_id || conversationId}`
  const avatarUrl = activeConversation?.customer_avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${conversationId}`

  return (
    <div className="flex flex-col h-full bg-background text-foreground">
      <div className="px-4 h-14 border-b border-white/[0.08] bg-card flex items-center justify-between gap-3 shrink-0 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={avatarUrl}
            alt="Customer avatar"
            onError={(e) => { ;(e.target as HTMLImageElement).src = fallbackAvatar }}
            className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/[0.12] bg-[#17191D]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-sm font-semibold text-zinc-100 truncate">
                {activeConversation?.customer_name || `Khách hàng #${conversationId}`}
              </h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="inline-flex items-center justify-center shrink-0 h-6 px-2 rounded-md bg-[#17191D] border border-white/[0.10]"
                    title={isZalo ? 'Kênh Zalo' : 'Kênh Messenger'}
                  >
                    {isZalo ? (
                      <ZaloIcon className="h-3.5 w-auto text-[#0068FF]" />
                    ) : (
                      <MessengerIcon className="w-4 h-4 text-[#0084FF]" />
                    )}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{isZalo ? 'Kênh Zalo' : 'Kênh Facebook Messenger'}</TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10.5px] text-zinc-500 truncate mt-0.5">
              <span className="truncate">
                #{activeConversation?.channel_conversation_id || `UID_${conversationId}`}
              </span>
              {activeConversation?.customer_phone && (
                <>
                  <span className="text-zinc-700">•</span>
                  <span className="inline-flex items-center gap-1 text-[#38C6DF] shrink-0">
                    <Phone className="w-2.5 h-2.5" strokeWidth={1.75} />
                    {activeConversation.customer_phone}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {activeConversation?.inbox_link && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="secondary" size="sm" asChild className="shrink-0">
                <a href={activeConversation.inbox_link} target="_blank" rel="noreferrer">
                  <span className="hidden sm:inline">{isZalo ? 'Mở trên Zalo' : 'Mở trên Meta'}</span>
                  <span className="sm:hidden">{isZalo ? 'Zalo' : 'Meta'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                </a>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isZalo ? 'Mở hội thoại gốc trên Zalo Web' : 'Mở hội thoại gốc trên Meta Business Suite'}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 px-4 py-5 overflow-y-auto space-y-2.5">
        {loading ? (
          <div className="space-y-4 max-w-xl mx-auto pt-4">
            <div className="flex items-end gap-2.5"><Skeleton className="w-7 h-7 rounded-full shrink-0" /><Skeleton className="h-14 w-64 rounded-xl" /></div>
            <div className="flex justify-end"><Skeleton className="h-12 w-56 rounded-xl" /></div>
            <div className="flex items-end gap-2.5"><Skeleton className="w-7 h-7 rounded-full shrink-0" /><Skeleton className="h-16 w-72 rounded-xl" /></div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-xs text-zinc-500">
            Chưa có tin nhắn nào trong hội thoại này.
          </div>
        ) : (
          messages.map((msg, idx) => {
            const prevMsg = idx > 0 ? messages[idx - 1] : null
            const showDateDivider =
              !prevMsg ||
              new Date(prevMsg.created_at).toDateString() !== new Date(msg.created_at).toDateString()
            const showAvatar =
              msg.sender_type === 'customer' &&
              (!prevMsg || prevMsg.sender_type !== 'customer' || showDateDivider)
            return (
              <MessageBubble
                key={msg.id}
                message={msg}
                showDateDivider={showDateDivider}
                showAvatar={showAvatar}
                avatarUrl={avatarUrl}
                fallbackAvatarUrl={fallbackAvatar}
              />
            )
          })
        )}
      </div>

      <form onSubmit={handleSendMessage} className="p-3 border-t border-white/[0.08] bg-[#0D0E11]">
        <div className="flex items-center gap-2 bg-[#14161A] border border-white/[0.10] focus-within:border-[#0E8FA6] rounded-xl pl-3.5 pr-1.5 py-1.5 transition-colors">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Nhắn tin cho ${activeConversation?.customer_name || 'khách hàng'}...`}
            className="flex-1 bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none py-1"
          />
          <Button type="submit" size="sm" disabled={!inputText.trim()} className="px-3.5">
            <span>Gửi</span>
            <SendHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      </form>
    </div>
  )
}

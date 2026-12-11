import { useState, useEffect, useRef } from 'react'
import { Search, RefreshCw, X, Phone, ArrowUpRight, Inbox, WifiOff, Clock, CheckCircle2, Truck, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { loadCachedConversations, saveCachedConversations } from '@/utils/realtimeCache'

export type ConversationItem = {
  id: number
  channel: string
  channel_conversation_id: string
  customer_id: number | null
  customer_name: string
  customer_avatar: string
  customer_phone: string | null
  inbox_link: string
  last_message: string | null
  last_message_at: string | null
  order_id: number | null
  order_code: string | null
  order_status: 'draft' | 'processing' | 'dispatching' | 'pushed_to_vietship' | 'packed' | 'shipping' | 'delivered' | 'returned' | 'cancelled' | null
  total_amount: string | number | null
}

type Props = {
  activeConvId: number | null
  refreshTick?: number
  onSelect: (convId: number, customerId: number | null, convData?: ConversationItem) => void
}

export default function ConversationList({ activeConvId, refreshTick = 0, onSelect }: Props) {
  const [conversations, setConversations] = useState<ConversationItem[]>(() => loadCachedConversations())
  const [loading, setLoading] = useState<boolean>(true)
  const [isOfflineCache, setIsOfflineCache] = useState<boolean>(false)
  const [filterTab, setFilterTab] = useState<'all' | 'draft' | 'processing' | 'no_order'>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const searchInputRef = useRef<HTMLInputElement>(null)

  const fetchConversations = async () => {
    try {
      const res = await fetch('/api/conversations')
      if (res.ok) {
        const json = await res.json()
        if (json.success && Array.isArray(json.data)) {
          setConversations(json.data)
          saveCachedConversations(json.data)
          setIsOfflineCache(false)
          return
        }
      }
      const cached = loadCachedConversations()
      if (cached.length > 0) {
        setConversations(cached)
        setIsOfflineCache(true)
      }
    } catch {
      const cached = loadCachedConversations()
      if (cached.length > 0) {
        setConversations(cached)
      }
      setIsOfflineCache(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConversations()
    const interval = setInterval(fetchConversations, 4000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (refreshTick > 0) fetchConversations()
  }, [refreshTick])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (conversations.length === 0) return

    if (!activeConvId) {
      onSelect(conversations[0].id, conversations[0].customer_id, conversations[0])
      return
    }

    const current = conversations.find((c) => c.id === activeConvId)
    if (current) {
      onSelect(current.id, current.customer_id, current)
    } else {
      onSelect(conversations[0].id, conversations[0].customer_id, conversations[0])
    }
  }, [conversations, activeConvId, onSelect])

  const filteredConversations = conversations.filter((item) => {
    if (filterTab === 'draft' && item.order_status !== 'draft') return false
    if (
      filterTab === 'processing' &&
      !['processing', 'dispatching', 'pushed_to_vietship', 'packed', 'shipping', 'delivered'].includes(item.order_status || '')
    ) return false
    if (filterTab === 'no_order' && item.order_status !== null) return false

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      const matchName = item.customer_name?.toLowerCase().includes(q)
      const matchPhone = item.customer_phone?.includes(q)
      const matchMsg = item.last_message?.toLowerCase().includes(q)
      return matchName || matchPhone || matchMsg
    }
    return true
  })

  const formatTime = (isoString: string | null) => {
    if (!isoString) return ''
    const d = new Date(isoString)
    const now = new Date()
    const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000)
    if (diffMin < 1) return 'now'
    if (diffMin < 60) return `${diffMin}m`
    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) return `${diffHours}h`
    return `${d.getDate()}/${d.getMonth() + 1}`
  }

  return (
    <div className="flex flex-col h-full bg-card text-foreground">
      {/* Header */}
      <div className="p-3 border-b border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
              HỘI THOẠI
            </h2>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] tabular-nums">
              {filteredConversations.length}
            </Badge>
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => {
                  setLoading(true)
                  fetchConversations()
                }}
                aria-label="Làm mới danh sách"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38C6DF]' : ''}`} strokeWidth={1.75} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Làm mới danh sách</TooltipContent>
          </Tooltip>
        </div>

        {isOfflineCache && (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300 font-mono text-[10px]">
            <WifiOff className="w-3 h-3 shrink-0" strokeWidth={1.75} />
            <span className="truncate">
              {conversations.length > 0 ? 'Ngoại tuyến · Dữ liệu gần nhất' : 'Mất kết nối máy chủ'}
            </span>
          </div>
        )}

        {/* Tìm kiếm kèm phím tắt ⌘K */}
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" strokeWidth={1.75} />
          <Input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên, SĐT, nội dung..."
            className="bg-background pl-8 pr-10 h-8"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 p-0.5 text-zinc-400 hover:text-zinc-100 cursor-pointer"
              aria-label="Xóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          ) : (
            <kbd className="absolute right-2 font-mono text-[9px] text-zinc-500 px-1 py-0.5 rounded bg-[#17191D] border border-white/[0.08] pointer-events-none">
              ⌘K
            </kbd>
          )}
        </div>

        {/* Bộ lọc 4 tab dùng shadcn Tabs */}
        <Tabs
          value={filterTab}
          onValueChange={(val) => setFilterTab(val as 'all' | 'draft' | 'processing' | 'no_order')}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-4 h-7">
            <TabsTrigger value="all" className="px-1 py-0.5 text-[10px] data-[state=active]:bg-[#1D2026] data-[state=active]:text-zinc-100">
              Tất cả
            </TabsTrigger>
            <TabsTrigger value="draft" className="px-1 py-0.5 text-[10px] data-[state=active]:bg-[#1D2026] data-[state=active]:text-zinc-100">
              <Clock className="w-2.5 h-2.5 text-amber-400 shrink-0" strokeWidth={2} />
              Chờ chốt
            </TabsTrigger>
            <TabsTrigger value="processing" className="px-1 py-0.5 text-[10px] data-[state=active]:bg-[#1D2026] data-[state=active]:text-zinc-100">
              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" strokeWidth={2} />
              Đã chốt
            </TabsTrigger>
            <TabsTrigger value="no_order" className="px-1 py-0.5 text-[10px] data-[state=active]:bg-[#1D2026] data-[state=active]:text-zinc-100">
              Tư vấn
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Danh sách hội thoại */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {loading && conversations.length === 0 ? (
          <div className="p-2 space-y-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="flex items-start gap-2.5 p-2 rounded-lg">
                <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-2.5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="p-8 flex flex-col items-center justify-center text-center text-zinc-500 gap-2">
            <div className="w-10 h-10 rounded-xl bg-[#17191D] border border-white/[0.08] flex items-center justify-center">
              <Inbox className="w-4 h-4 text-zinc-500" strokeWidth={1.5} />
            </div>
            <p className="text-xs text-zinc-400">
              {conversations.length === 0
                ? 'Chưa có cuộc hội thoại nào từ Facebook / Zalo.'
                : 'Không có cuộc hội thoại khớp bộ lọc.'}
            </p>
            {conversations.length === 0 && (
              <p className="text-[11px] text-zinc-500">
                Đang chờ kết nối máy chủ để đồng bộ hội thoại.
              </p>
            )}
          </div>
        ) : (
          filteredConversations.map((item) => {
            const isSelected = activeConvId === item.id

            return (
              <div
                key={item.id}
                onClick={() => onSelect(item.id, item.customer_id, item)}
                className={`relative px-2.5 py-2.5 rounded-lg cursor-pointer transition-colors group border ${
                  isSelected
                    ? 'bg-[#17191D] border-[#0E8FA6]/45'
                    : 'bg-transparent border-transparent hover:bg-[#15171B] hover:border-white/[0.06]'
                }`}
              >
                {isSelected && (
                  <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-r bg-[#0E8FA6]" />
                )}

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
                      className={`absolute -bottom-0.5 -right-0.5 w-[17px] h-[17px] rounded-full text-white flex items-center justify-center ring-2 ring-[#111215] ${
                        item.channel === 'zalo' ? 'bg-[#0068FF]' : 'bg-[#1877F2]'
                      }`}
                      title={item.channel === 'zalo' ? 'Kênh Zalo' : 'Kênh Facebook Messenger'}
                    >
                      {item.channel === 'zalo' ? (
                        <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M6.5 6.5h11l-11 11h11" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="currentColor" aria-hidden="true">
                          <path d="M12 2C6.48 2 2 6.14 2 11.25c0 2.9 1.45 5.49 3.72 7.18V22l3.4-1.87c.9.25 1.87.39 2.88.39 5.52 0 10-4.14 10-9.27S17.52 2 12 2zm1.06 12.46l-2.55-2.72-4.97 2.72 5.47-5.81 2.61 2.72 4.91-2.72-5.47 5.81z" />
                        </svg>
                      )}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <h3
                        className={`text-[12.5px] font-medium truncate ${
                          isSelected ? 'text-white' : 'text-zinc-200'
                        }`}
                      >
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

                    <p className="text-[11.5px] text-zinc-400 truncate mt-0.5">
                      {item.last_message || 'Chưa có nội dung tin nhắn'}
                    </p>

                    <div className="flex items-center justify-between mt-1.5 text-[10px]">
                      {item.order_status === 'draft' ? (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                          <Clock className="w-3 h-3 text-amber-400 shrink-0" strokeWidth={2} />
                          Đơn nháp
                        </span>
                      ) : item.order_status === 'pushed_to_vietship' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                          <Truck className="w-3 h-3 text-emerald-400 shrink-0" strokeWidth={2} />
                          Đã đẩy VietShip
                        </span>
                      ) : item.order_status === 'processing' ? (
                        <span className="inline-flex items-center gap-1 text-[#38C6DF] font-medium">
                          <Clock className="w-3 h-3 text-[#38C6DF] shrink-0" strokeWidth={2} />
                          Chờ gom đợt
                        </span>
                      ) : item.order_status === 'dispatching' ? (
                        <span className="inline-flex items-center gap-1 text-[#38C6DF] font-medium">
                          <Loader2 className="w-3 h-3 text-[#38C6DF] shrink-0 animate-spin" strokeWidth={2} />
                          Đang đẩy đợt
                        </span>
                      ) : (
                        <span className="text-zinc-500">Chưa có đơn</span>
                      )}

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
          })
        )}
      </div>
    </div>
  )
}

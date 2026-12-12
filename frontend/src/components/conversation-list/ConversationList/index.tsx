import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Clock, Inbox, RefreshCw, Search, WifiOff, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { loadCachedConversations, saveCachedConversations } from '@/utils/realtimeCache'
import ConversationRow, { type ConversationItem } from './ConversationRow'

export type { ConversationItem }

type Props = {
  activeConvId: number | null
  refreshTick?: number
  onSelect: (convId: number, customerId: number | null, convData?: ConversationItem) => void
}

const CONFIRMED_STATUSES = ['processing', 'dispatching', 'pushed_to_vietship', 'packed', 'shipping', 'delivered']
const SEEN_STORAGE_KEY = 'gomdon_seen_messages_v1'

function loadSeenMap(): Record<number, number> {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveSeenMap(map: Record<number, number>) {
  try {
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Bỏ qua nếu bộ nhớ trình duyệt đầy
  }
}

export default function ConversationList({ activeConvId, refreshTick = 0, onSelect }: Props) {
  const [conversations, setConversations] = useState<ConversationItem[]>(() => loadCachedConversations())
  const [loading, setLoading] = useState<boolean>(true)
  const [isOfflineCache, setIsOfflineCache] = useState<boolean>(false)
  const [filterTab, setFilterTab] = useState<'all' | 'draft' | 'processing' | 'no_order'>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [seenMap, setSeenMap] = useState<Record<number, number>>(() => loadSeenMap())
  const seenInitRef = useRef<boolean>(Object.keys(loadSeenMap()).length > 0)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const markConversationSeen = (conv: ConversationItem) => {
    const msgId = Number(conv.last_message_id || 0)
    if (!msgId) return
    setSeenMap((prev) => {
      if ((prev[conv.id] || 0) >= msgId) return prev
      const next = { ...prev, [conv.id]: msgId }
      saveSeenMap(next)
      return next
    })
  }

  const fetchConversations = async () => {
    try {
      const res = await fetch('/api/conversations')
      if (res.ok) {
        const json = await res.json()
        if (json.success && Array.isArray(json.data)) {
          const rows: ConversationItem[] = json.data
          // Lần đầu mở trình duyệt chưa có mốc đọc: ghi nhận các hội thoại cũ đã đọc, chỉ chừa tin khách mới (< 3 phút) chưa xem
          if (!seenInitRef.current && rows.length > 0) {
            seenInitRef.current = true
            const now = Date.now()
            const initial: Record<number, number> = {}
            for (const row of rows) {
              const msgId = Number(row.last_message_id || 0)
              const msgTs = row.last_message_at ? new Date(row.last_message_at).getTime() : 0
              const isVeryRecentCustomer = row.last_message_sender === 'customer' && now - msgTs < 3 * 60 * 1000
              if (msgId && !isVeryRecentCustomer) {
                initial[row.id] = msgId
              }
            }
            saveSeenMap(initial)
            setSeenMap(initial)
          }
          setConversations(rows)
          saveCachedConversations(rows)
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
      if (cached.length > 0) setConversations(cached)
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
      markConversationSeen(conversations[0])
      onSelect(conversations[0].id, conversations[0].customer_id, conversations[0])
      return
    }
    const current = conversations.find((c) => c.id === activeConvId)
    if (current) {
      markConversationSeen(current)
      onSelect(current.id, current.customer_id, current)
    } else {
      markConversationSeen(conversations[0])
      onSelect(conversations[0].id, conversations[0].customer_id, conversations[0])
    }
  }, [conversations, activeConvId, onSelect])

  const filteredConversations = conversations.filter((item) => {
    if (filterTab === 'draft' && item.order_status !== 'draft') return false
    if (filterTab === 'processing' && !CONFIRMED_STATUSES.includes(item.order_status || '')) return false
    if (filterTab === 'no_order' && item.order_status !== null) return false

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      return Boolean(
        item.customer_name?.toLowerCase().includes(q) ||
        item.customer_phone?.includes(q) ||
        item.last_message?.toLowerCase().includes(q)
      )
    }
    return true
  })

  return (
    <div className="flex flex-col h-full bg-card text-foreground">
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
              <p className="text-[11px] text-zinc-500">Đang chờ kết nối máy chủ để đồng bộ hội thoại.</p>
            )}
          </div>
        ) : (
          filteredConversations.map((item) => {
            const isSelected = activeConvId === item.id
            const msgId = Number(item.last_message_id || 0)
            const isUnread = !isSelected && msgId > 0 && msgId > (seenMap[item.id] || 0)
            return (
              <ConversationRow
                key={item.id}
                item={item}
                isSelected={isSelected}
                isUnread={isUnread}
                onSelect={() => {
                  markConversationSeen(item)
                  onSelect(item.id, item.customer_id, item)
                }}
              />
            )
          })
        )}
      </div>
    </div>
  )
}

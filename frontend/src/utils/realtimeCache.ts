import type { ConversationItem } from '../components/conversation-list/ConversationList'
import type { ChatMessage } from '../components/message-thread/MessageThread'
import type { OrderDetail, CatalogSkuOption } from '../components/order-panel/OrderPanel'

const KEYS = {
  CONVERSATIONS: 'gomdon_realtime_conversations_v1',
  MESSAGES_PREFIX: 'gomdon_realtime_messages_v1_',
  ORDER_PREFIX: 'gomdon_realtime_order_v1_',
  CATALOG: 'gomdon_realtime_catalog_v1',
}

function safeRead<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Bỏ qua nếu trình duyệt chặn hoặc đầy bộ nhớ localStorage
  }
}

export function saveCachedConversations(list: ConversationItem[]): void {
  const realOnly = list.filter((c) => c && c.id > 0)
  if (realOnly.length > 0) {
    safeWrite(KEYS.CONVERSATIONS, realOnly)
  }
}

export function loadCachedConversations(): ConversationItem[] {
  const cached = safeRead<ConversationItem[]>(KEYS.CONVERSATIONS)
  if (!Array.isArray(cached)) return []
  return cached.filter((c) => c && c.id > 0)
}

export function saveCachedMessages(conversationId: number, messages: ChatMessage[]): void {
  if (conversationId > 0) {
    safeWrite(`${KEYS.MESSAGES_PREFIX}${conversationId}`, messages)
  }
}

export function loadCachedMessages(conversationId: number): ChatMessage[] {
  if (conversationId <= 0) return []
  const cached = safeRead<ChatMessage[]>(`${KEYS.MESSAGES_PREFIX}${conversationId}`)
  return Array.isArray(cached) ? cached : []
}

export function saveCachedOrder(customerId: number, channel: string, order: OrderDetail | null): void {
  if (customerId <= 0) return
  const key = `${KEYS.ORDER_PREFIX}${customerId}_${channel || 'all'}`
  if (order) {
    safeWrite(key, order)
  } else {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // ignore
    }
  }
}

export function loadCachedOrder(customerId: number, channel: string): OrderDetail | null {
  if (customerId <= 0) return null
  return safeRead<OrderDetail>(`${KEYS.ORDER_PREFIX}${customerId}_${channel || 'all'}`)
}

export function saveCachedCatalog(items: CatalogSkuOption[]): void {
  if (items.length > 0) {
    safeWrite(KEYS.CATALOG, items)
  }
}

export function loadCachedCatalog(): CatalogSkuOption[] {
  const cached = safeRead<CatalogSkuOption[]>(KEYS.CATALOG)
  return Array.isArray(cached) ? cached : []
}

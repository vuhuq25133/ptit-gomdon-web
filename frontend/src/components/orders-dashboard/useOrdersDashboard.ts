import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/providers/AuthProvider'
import type { OrderSortDir, OrderSortField } from './OrdersTable'
import type { BatchSummary, GoldSummary, UnifiedOrder } from './orderDashboardShared'

export function useOrdersDashboard() {
  const { isAdmin, canManageWarehouse, refreshSession } = useAuth()
  const [orders, setOrders] = useState<UnifiedOrder[]>([])
  const [gold, setGold] = useState<GoldSummary | null>(null)
  const [batchSummary, setBatchSummary] = useState<BatchSummary | null>(null)
  const [countdownSec, setCountdownSec] = useState(0)
  const [dispatchingBatch, setDispatchingBatch] = useState(false)
  const [loading, setLoading] = useState(true)
  const [channelFilter, setChannelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchBy, setSearchBy] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [sortBy, setSortBy] = useState<OrderSortField>('created_at')
  const [sortDir, setSortDir] = useState<OrderSortDir>('desc')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [totalOrders, setTotalOrders] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [pushingOrderId, setPushingOrderId] = useState<number | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<UnifiedOrder | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [toast, setToast] = useState<{ type: 'success' | 'warning'; text: string } | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [searchQuery])

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortDir
      })
      if (channelFilter !== 'all') qs.set('channel', channelFilter)
      if (statusFilter !== 'all') qs.set('status', statusFilter)
      if (debouncedQuery) {
        qs.set('q', debouncedQuery)
        if (searchBy !== 'all') qs.set('searchBy', searchBy)
      }

      const [ordersRes, goldRes, batchRes] = await Promise.all([
        fetch(`/api/orders?${qs.toString()}`),
        fetch('/api/orders/gold-summary'),
        fetch('/api/orders/batch/summary').catch(() => null)
      ])
      if (ordersRes.status === 401 || goldRes.status === 401) {
        void refreshSession()
        return
      }
      const [ordersJson, goldJson] = await Promise.all([ordersRes.json(), goldRes.json()])
      if (ordersJson?.success && Array.isArray(ordersJson.data)) {
        setOrders(ordersJson.data)
        const nextTotal = Number(ordersJson.total ?? ordersJson.pagination?.total ?? ordersJson.data.length)
        const nextTotalPages = Math.max(1, Number(ordersJson.totalPages ?? ordersJson.pagination?.totalPages ?? 1))
        setTotalOrders(nextTotal)
        setTotalPages(nextTotalPages)
        if (page > nextTotalPages) setPage(nextTotalPages)
      }
      if (goldJson?.success && goldJson.data) setGold(goldJson.data)
      if (batchRes && batchRes.ok) {
        const batchJson = await batchRes.json()
        if (batchJson?.success) {
          setBatchSummary(batchJson)
          setCountdownSec(Number(batchJson.schedule?.seconds_until_cutoff || 0))
        }
      }
    } catch {
      // Giữ nguyên dữ liệu hiện tại nếu lỗi mạng tạm thời
    } finally {
      if (!silent) setLoading(false)
    }
  }, [channelFilter, statusFilter, searchBy, debouncedQuery, sortBy, sortDir, page, limit, refreshSession])

  useEffect(() => {
    fetchData(false)
    const timer = setInterval(() => fetchData(true), 5000)
    return () => clearInterval(timer)
  }, [fetchData])

  useEffect(() => {
    const tick = setInterval(() => setCountdownSec((p) => (p > 0 ? p - 1 : 0)), 1000)
    return () => clearInterval(tick)
  }, [])

  const handleSortChange = (field: OrderSortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortDir(field === 'created_at' || field === 'total_amount' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const handleOpenOrderDetail = useCallback(async (ord: UnifiedOrder) => {
    setSelectedOrder(ord)
    try {
      const res = await fetch(`/api/orders/${ord.id}`)
      if (res.status === 401) { void refreshSession(); return }
      const json = await res.json()
      if (json?.success && json.data) {
        setSelectedOrder((prev) => (prev && prev.id === ord.id ? json.data : prev))
      }
    } catch {
      // Giữ nguyên dữ liệu tóm tắt nếu mạng tạm gián đoạn
    }
  }, [refreshSession])

  const handleDispatchBatch = async () => {
    if (dispatchingBatch) return
    setDispatchingBatch(true); setToast(null)
    try {
      const json = await (await fetch('/api/orders/batch/dispatch', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trigger: 'manual' })
      })).json()
      if (json.success) {
        if (json.dispatched_orders > 0) {
          const saveNote = json.merged_savings > 0 ? ` (gộp tiết kiệm ${json.merged_savings} kiện)` : ''
          setToast({
            type: 'success',
            text: `Đẩy đợt ${json.batch_id} thành công: ${json.dispatched_orders} đơn → ${json.dispatched_parcels} kiện${saveNote} · Đã xếp hàng đợi nhắn mã vận đơn khách.`
          })
        } else {
          setToast({ type: 'warning', text: json.message || 'Hiện không có đơn chờ gom đợt.' })
        }
        fetchData(true)
      } else {
        setToast({ type: 'warning', text: `Chưa đẩy được đợt vận chuyển: ${json.error || 'VietShip chưa phản hồi.'}` })
      }
    } catch {
      setToast({ type: 'warning', text: 'Không thể kết nối máy chủ khi đẩy đợt vận chuyển.' })
    } finally {
      setDispatchingBatch(false)
    }
  }

  const handleExpressPush = async (orderId: number) => {
    setPushingOrderId(orderId); setToast(null)
    try {
      const json = await (await fetch(`/api/orders/${orderId}/express-push`, { method: 'POST' })).json()
      if (json.success) {
        setToast({
          type: 'success',
          text: `Đẩy Hỏa tốc thành công đơn #${orderId} → VietShip (${json.data?.tracking_code || json.data?.vietship_order_id}) · Đã xếp hàng đợi báo khách.`
        })
        fetchData(true)
        if (selectedOrder?.id === orderId && json.data) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...json.data } : null))
        }
      } else {
        setToast({ type: 'warning', text: `Chưa đẩy Hỏa tốc được đơn #${orderId}: ${json.vietship_error || json.error || 'Không thể kết nối VietShip.'}` })
      }
    } catch {
      setToast({ type: 'warning', text: 'Không thể kết nối máy chủ khi đẩy Hỏa tốc.' })
    } finally {
      setPushingOrderId(null)
    }
  }

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedCode(text)
    setTimeout(() => setCopiedCode(null), 1600)
  }

  return {
    isAdmin, canManageWarehouse, orders, gold, batchSummary, countdownSec, dispatchingBatch, loading,
    channelFilter, statusFilter, searchBy, searchQuery, sortBy, sortDir,
    page, limit, totalOrders, totalPages, pushingOrderId, selectedOrder, copiedCode, toast,
    setToast, setSelectedOrder, setPage, setSearchQuery,
    setChannelFilter: (v: string) => { setChannelFilter(v); setPage(1) },
    setStatusFilter: (v: string) => { setStatusFilter(v); setPage(1) },
    setSearchBy: (v: string) => { setSearchBy(v); setPage(1) },
    setLimit: (v: number) => { setLimit(v); setPage(1) },
    clearSearch: () => { setSearchQuery(''); setDebouncedQuery(''); setPage(1) },
    fetchData, handleSortChange, handleOpenOrderDetail, handleDispatchBatch, handleExpressPush, handleCopy
  }
}

const { getMiddlewareBaseUrl, buildMiddlewareHeaders } = require('./middlewareClient');

// Đọc phiên nháp tư vấn từ Redis qua Middleware (best-effort, không làm sập BFF)
const fetchDraftContext = async (channel, senderId) => {
  if (!channel || !senderId) return null;
  try {
    const qs = `channel=${encodeURIComponent(channel)}&sender_id=${encodeURIComponent(senderId)}`;
    const res = await fetch(`${getMiddlewareBaseUrl()}/internal/draft-context?${qs}`, {
      headers: buildMiddlewareHeaders(),
      signal: AbortSignal.timeout(1500)
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
};

// Xóa key Redis draft_ctx sau khi chốt hoặc hủy đơn
const clearDraftContext = async (channel, senderId) => {
  if (!channel || !senderId) return false;
  try {
    const qs = `channel=${encodeURIComponent(channel)}&sender_id=${encodeURIComponent(senderId)}`;
    await fetch(`${getMiddlewareBaseUrl()}/internal/draft-context?${qs}`, {
      method: 'DELETE',
      headers: buildMiddlewareHeaders(),
      signal: AbortSignal.timeout(1500)
    });
    return true;
  } catch {
    return false;
  }
};

// Gỡ hoặc áp dụng mục conflict trên Redis draft_ctx
const resolveDraftConflict = async (channel, senderId, field, applyValue = false) => {
  if (!channel || !senderId || !field) return null;
  try {
    const res = await fetch(`${getMiddlewareBaseUrl()}/internal/draft-context/resolve-conflict`, {
      method: 'POST',
      headers: buildMiddlewareHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ channel, sender_id: String(senderId), field, apply_value: Boolean(applyValue) }),
      signal: AbortSignal.timeout(1500)
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
};

// Tự tìm channel_conversation_id nếu BFF chỉ biết (customerId, channel) rồi xóa Redis
const clearDraftContextForOrder = async (pool, channel, customerId, explicitSenderId = null) => {
  if (!channel) return;
  let senderId = explicitSenderId;
  if (!senderId && customerId) {
    try {
      const { rows } = await pool.query(
        'SELECT channel_conversation_id FROM conversations WHERE customer_id = $1 AND channel = $2 ORDER BY id DESC LIMIT 1;',
        [customerId, channel]
      );
      senderId = rows[0]?.channel_conversation_id || null;
    } catch {
      senderId = null;
    }
  }
  if (senderId) {
    await clearDraftContext(channel, senderId);
  }
};

module.exports = {
  fetchDraftContext,
  clearDraftContext,
  resolveDraftConflict,
  clearDraftContextForOrder
};

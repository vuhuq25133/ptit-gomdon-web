const pool = require('../config/db');

/**
 * Helper dùng chung: Gửi tin nhắn ra kênh thật (Facebook Messenger / Zalo Bridge)
 */
const dispatchChannelMessage = async (channel, recipientId, text) => {
  const cleanText = String(text || '').trim();
  if (!recipientId || !cleanText) {
    return { delivered: false, reason: 'missing_recipient_or_text' };
  }

  if (channel === 'facebook') {
    const pageAccessToken = process.env.FB_PAGE_ACCESS_TOKEN;
    if (!pageAccessToken) {
      return { delivered: false, reason: 'missing_fb_token' };
    }
    try {
      const fbRes = await fetch(`https://graph.facebook.com/v20.0/me/messages?access_token=${pageAccessToken}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text: cleanText }
        }),
        signal: AbortSignal.timeout(4000)
      });
      const fbData = await fbRes.json();
      console.log(`[Facebook Send API] Gửi tin nhắn đến PSID ${recipientId}:`, fbData);
      return { delivered: fbRes.ok && !fbData.error, provider: 'facebook', response: fbData };
    } catch (fbErr) {
      console.error('[Facebook Send API Error]:', fbErr.message);
      return { delivered: false, provider: 'facebook', error: fbErr.message };
    }
  }

  if (channel === 'zalo') {
    const zaloBridgeUrl = process.env.ZALO_BRIDGE_URL || 'http://127.0.0.1:5000/zalo/send';
    try {
      const zlRes = await fetch(zaloBridgeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient_id: recipientId,
          text: cleanText
        }),
        signal: AbortSignal.timeout(4000)
      });
      const zlData = await zlRes.json();
      console.log(`[Zalo Bridge Send] Gửi tin nhắn đến Zalo UID ${recipientId}:`, zlData);
      return { delivered: Boolean(zlData.success), provider: 'zalo', response: zlData };
    } catch (zlErr) {
      console.error('[Zalo Bridge Send Error]:', zlErr.message);
      return { delivered: false, provider: 'zalo', error: zlErr.message };
    }
  }

  return { delivered: false, reason: `unsupported_channel_${channel}` };
};

/**
 * Task B.2: Tự động gửi thông báo xác nhận đơn & mã vận đơn VNPOST_... về FB/Zalo khách
 * đồng thời lưu bản ghi vào bảng `messages` để hiển thị ngay trên Cột 2.
 * Sử dụng khóa `external_message_id` (UNIQUE conversation_id, external_message_id) để chống gửi trùng 100% ở tầng DB!
 */
const sendSystemNotificationToCustomer = async (customerId, channel, content, dedupKey = null) => {
  if (!customerId || !channel || !content) {
    return { notified: false, reason: 'missing_params' };
  }
  try {
    const convResult = await pool.query(`
      SELECT id, channel, channel_conversation_id
      FROM conversations
      WHERE customer_id = $1 AND channel = $2
      ORDER BY id DESC
      LIMIT 1;
    `, [customerId, channel]);

    if (convResult.rows.length === 0) {
      return { notified: false, reason: 'conversation_not_found' };
    }

    const conv = convResult.rows[0];
    const insertResult = await pool.query(`
      INSERT INTO messages (conversation_id, sender_type, content, has_extracted_order, external_message_id, created_at)
      VALUES ($1, 'shop', $2, false, $3, NOW())
      ON CONFLICT (conversation_id, external_message_id) DO NOTHING
      RETURNING id, conversation_id, sender_type, content, has_extracted_order, created_at;
    `, [conv.id, content.trim(), dedupKey]);

    // Nếu xung đột khóa chống trùng -> Tin báo mã vận đơn này ĐÃ được gửi trước đó -> Dừng ngay, không gửi lặp ra FB/Zalo!
    if (dedupKey && insertResult.rows.length === 0) {
      return { notified: false, duplicate_prevented: true };
    }

    const dispatch = await dispatchChannelMessage(conv.channel, conv.channel_conversation_id, content.trim());
    return {
      notified: true,
      delivered: dispatch.delivered,
      message: insertResult.rows[0],
      dispatch
    };
  } catch (err) {
    console.error('[sendSystemNotificationToCustomer] lỗi:', err.message);
    return { notified: false, error: err.message };
  }
};

/**
 * GET /api/conversations/:id/messages
 * Lấy toàn bộ lịch sử tin nhắn xuyên suốt của khách hàng trong hội thoại (cho Cột 2),
 * gộp theo đúng cặp (channel, channel_conversation_id) để hiển thị liền mạch như Messenger thật.
 */
const getMessages = async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(`
      SELECT
        m.id,
        m.conversation_id,
        m.sender_type,
        m.content,
        m.has_extracted_order,
        m.created_at
      FROM messages m
      JOIN conversations c ON c.id = m.conversation_id
      WHERE (c.channel, c.channel_conversation_id) = (
        SELECT channel, channel_conversation_id FROM conversations WHERE id = $1 LIMIT 1
      )
      ORDER BY m.created_at ASC, m.id ASC;
    `, [id]);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('[messageController] getMessages lỗi:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * POST /api/conversations/:id/messages
 * Gửi tin nhắn phản hồi cho khách (Lưu DB + Gọi Meta Graph API / Zalo Bridge).
 */
const sendMessage = async (req, res) => {
  const { id } = req.params;
  const { content } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ success: false, error: 'Nội dung tin nhắn không được để trống.' });
  }

  try {
    const convResult = await pool.query(`
      SELECT id, channel, channel_conversation_id FROM conversations WHERE id = $1
    `, [id]);

    if (convResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Hội thoại không tồn tại.' });
    }

    const conv = convResult.rows[0];

    const insertResult = await pool.query(`
      INSERT INTO messages (conversation_id, sender_type, content, has_extracted_order, created_at)
      VALUES ($1, 'shop', $2, false, NOW())
      RETURNING id, conversation_id, sender_type, content, has_extracted_order, created_at;
    `, [id, content.trim()]);

    const savedMsg = insertResult.rows[0];
    await dispatchChannelMessage(conv.channel, conv.channel_conversation_id, content.trim());

    res.json({ success: true, data: savedMsg });
  } catch (err) {
    console.error('[messageController] sendMessage lỗi:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  getMessages,
  sendMessage,
  dispatchChannelMessage,
  sendSystemNotificationToCustomer
};

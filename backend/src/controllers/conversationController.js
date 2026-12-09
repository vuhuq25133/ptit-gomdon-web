const pool = require('../config/db');

/**
 * GET /api/conversations
 * Lấy danh sách hội thoại kèm thông tin khách và đơn nháp (nếu có).
 * Sắp xếp: mới nhất lên đầu.
 */
const getConversations = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        c.id,
        c.channel,
        c.channel_conversation_id,
        c.customer_id,
        c.created_at,
        COALESCE(
          c.sender_name, 
          cu.full_name, 
          CASE 
            WHEN c.channel = 'zalo' THEN 'Khách Zalo (' || RIGHT(c.channel_conversation_id, 6) || ')'
            ELSE 'Khách Facebook (' || RIGHT(c.channel_conversation_id, 6) || ')'
          END
        ) AS customer_name,
        COALESCE(
          c.sender_avatar,
          'https://api.dicebear.com/7.x/bottts/svg?seed=' || c.channel_conversation_id
        ) AS customer_avatar,
        cu.phone         AS customer_phone,
        CASE
          WHEN c.channel = 'zalo' THEN 'https://chat.zalo.me/?uid=' || c.channel_conversation_id
          ELSE 'https://business.facebook.com/latest/inbox/messenger?selected_item_id=' || c.channel_conversation_id
        END AS inbox_link,
        -- Tin nhắn cuối cùng (preview xuyên suốt lịch sử hội thoại của khách)
        (
          SELECT m.content
          FROM messages m
          JOIN conversations c2 ON c2.id = m.conversation_id
          WHERE c2.channel = c.channel AND c2.channel_conversation_id = c.channel_conversation_id
          ORDER BY m.created_at DESC, m.id DESC
          LIMIT 1
        ) AS last_message,
        (
          SELECT m.created_at
          FROM messages m
          JOIN conversations c2 ON c2.id = m.conversation_id
          WHERE c2.channel = c.channel AND c2.channel_conversation_id = c.channel_conversation_id
          ORDER BY m.created_at DESC, m.id DESC
          LIMIT 1
        ) AS last_message_at,
        -- Đơn hàng nháp liên quan (Ưu tiên đơn draft trước, khớp đúng kênh hội thoại)
        o.id             AS order_id,
        o.order_code,
        o.status         AS order_status,
        o.total_amount
      FROM conversations c
      LEFT JOIN customers cu ON cu.id = c.customer_id
      LEFT JOIN LATERAL (
        SELECT 
          ord.id, 
          ord.order_code, 
          ord.status, 
          ord.total_amount
        FROM orders ord 
        WHERE ord.customer_id = c.customer_id 
          AND ord.source_channel = c.channel
          AND ord.status IN ('draft', 'processing', 'pushed_to_vietship')
        ORDER BY 
          (CASE WHEN ord.status = 'draft' THEN 0 ELSE 1 END),
          COALESCE(ord.updated_at, ord.created_at) DESC 
        LIMIT 1
      ) o ON true
      ORDER BY COALESCE(
        (SELECT MAX(m.created_at) FROM messages m WHERE m.conversation_id = c.id),
        c.created_at
      ) DESC
      LIMIT 50;
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('[conversationController] getConversations lỗi:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = { getConversations };

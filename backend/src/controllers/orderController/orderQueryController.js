const pool = require('../../config/db');
const { ACTIVE_STATUSES_SQL, STOCK_EXCLUDED_STATUSES_SQL } = require('../../constants/orderStatus');
const { fetchDraftContext } = require('../../services/draftContextService');
const { maskPhone } = require('../../utils/maskPhone');

const GOLD_VIEWS_SQL = `
  CREATE OR REPLACE VIEW v_orders_by_channel AS
  SELECT
    source_channel,
    COUNT(*)::INT AS total_orders,
    COUNT(*) FILTER (WHERE status = 'draft')::INT AS draft_orders,
    COUNT(*) FILTER (WHERE status IN ('processing', 'dispatching'))::INT AS processing_orders,
    COUNT(*) FILTER (WHERE status IN ('pushed_to_vietship', 'packed', 'shipping', 'delivered'))::INT AS pushed_orders,
    COUNT(*) FILTER (WHERE status IN ('cancelled', 'returned'))::INT AS cancelled_orders,
    COALESCE(SUM(total_amount) FILTER (WHERE status NOT IN ('cancelled', 'returned')), 0)::NUMERIC(14, 2) AS gross_revenue
  FROM orders
  GROUP BY source_channel
  ORDER BY total_orders DESC;

  CREATE OR REPLACE VIEW v_chat_conversion_rate AS
  SELECT
    c.channel,
    COUNT(DISTINCT c.id)::INT AS total_conversations,
    COUNT(DISTINCT CASE WHEN o.id IS NOT NULL THEN c.id END)::INT AS converted_conversations,
    COUNT(DISTINCT o.id)::INT AS total_orders_from_chat,
    ROUND(100.0 * COUNT(DISTINCT CASE WHEN o.id IS NOT NULL THEN c.id END) / NULLIF(COUNT(DISTINCT c.id), 0), 2) AS conversion_rate_pct
  FROM conversations c
  LEFT JOIN orders o
    ON o.customer_id = c.customer_id
   AND o.source_channel = c.channel
   AND o.status NOT IN ('cancelled', 'returned')
  GROUP BY c.channel
  ORDER BY c.channel;

  CREATE OR REPLACE VIEW v_sync_audit_summary AS
  SELECT
    action,
    COUNT(*)::INT AS total_attempts,
    COUNT(*) FILTER (WHERE status = 'success')::INT AS success_count,
    COUNT(*) FILTER (WHERE status != 'success')::INT AS failed_count,
    ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'success') / NULLIF(COUNT(*), 0), 2) AS success_rate_pct,
    MAX(created_at) AS last_sync_at
  FROM sync_audit_logs
  GROUP BY action;
`;

// GET /api/orders/catalog — Danh mục 290 SKU kèm tồn kho live (trừ từ trạng thái processing trở đi)
const getCatalog = async (_req, res) => {
  try {
    const mwUrl = process.env.MIDDLEWARE_URL || 'http://127.0.0.1:8000';
    const json = await (await fetch(`${mwUrl}/inbound/landing-page/catalog`)).json();

    let rawSkus = Array.isArray(json?.skus) ? json.skus : [];
    if (rawSkus.length === 0 && Array.isArray(json?.base_products || json?.models)) {
      const defaultSizes = Array.isArray(json.sizes) ? json.sizes : ['S', 'M', 'L', 'XL', 'XXL'];
      for (const m of (json.base_products || json.models)) {
        for (const sz of (Array.isArray(m.sizes) ? m.sizes : defaultSizes)) {
          rawSkus.push({
            sku: `${m.code}-${sz}`, name: `${m.name} - Size ${sz}`, base_name: m.name,
            category: m.type || m.category || '', size: sz, price: Number(m.price || 250000), stock: 20
          });
        }
      }
    }

    if (rawSkus.length > 0) {
      const usageMap = {};
      try {
        const { rows } = await pool.query(`
          SELECT
            oi.sku,
            COALESCE(SUM(CASE WHEN o.status NOT IN (${STOCK_EXCLUDED_STATUSES_SQL}) THEN oi.quantity ELSE 0 END), 0)::int AS sold_qty,
            COALESCE(SUM(CASE WHEN o.status = 'draft' THEN oi.quantity ELSE 0 END), 0)::int AS reserved_qty
          FROM order_items oi
          JOIN orders o ON o.id = oi.order_id
          WHERE o.status NOT IN ('cancelled', 'returned')
          GROUP BY oi.sku;
        `);
        for (const r of rows) {
          usageMap[r.sku] = { sold_qty: Number(r.sold_qty || 0), reserved_qty: Number(r.reserved_qty || 0) };
        }
      } catch (dbErr) {
        console.warn('[orderQuery] Không thể tính tồn kho live:', dbErr.message);
      }

      const enriched = rawSkus.map((item) => {
        const initialStock = Number(item.stock ?? 20);
        const usage = usageMap[item.sku] || { sold_qty: 0, reserved_qty: 0 };
        return {
          ...item,
          initial_stock: initialStock,
          sold_qty: usage.sold_qty,
          reserved_qty: usage.reserved_qty,
          available_stock: Math.max(0, initialStock - usage.sold_qty)
        };
      });
      return res.json({ success: true, count: enriched.length, data: enriched });
    }
  } catch (err) {
    console.warn('[orderQuery] Không thể tải catalog:', err.message);
  }
  return res.json({ success: true, count: 0, data: [] });
};

// Truy vấn đơn Silver mới nhất của khách (ưu tiên draft -> processing -> đã đẩy)
const queryLatestSilverOrder = async (customerId, channel) => {
  if (!customerId) return null;
  const params = [customerId];
  let channelClause = '';
  if (channel) {
    params.push(channel);
    channelClause = `AND o.source_channel = $${params.length}`;
  }
  const { rows } = await pool.query(`
    SELECT
      o.id, o.order_code, o.source_channel, o.customer_id, o.status,
      o.shipping_name, o.shipping_phone, o.shipping_address, o.shipping_city,
      o.total_amount, o.vietship_order_id, o.tracking_code, o.note, o.created_at,
      COALESCE(
        json_agg(
          json_build_object(
            'id', oi.id, 'sku', oi.sku, 'name', oi.product_name, 'product_name', oi.product_name,
            'quantity', oi.quantity, 'unit_price', oi.price, 'price', oi.price, 'total_price', (oi.quantity * oi.price)
          )
        ) FILTER (WHERE oi.id IS NOT NULL),
        '[]'::json
      ) AS items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE o.customer_id = $1 ${channelClause} AND o.status IN (${ACTIVE_STATUSES_SQL})
    GROUP BY o.id
    ORDER BY
      (CASE WHEN o.status = 'draft' THEN 0 WHEN o.status IN ('processing', 'dispatching') THEN 1 ELSE 2 END),
      COALESCE(o.updated_at, o.created_at) DESC
    LIMIT 1;
  `, params);
  return rows[0] || null;
};

// GET /api/orders/draft-context
const getDraftContext = async (req, res) => {
  const channel = req.query.channel ? String(req.query.channel).trim().toLowerCase() : null;
  const senderId = req.query.sender_id ? String(req.query.sender_id).trim() : null;
  const customerId = req.query.customer_id && req.query.customer_id !== 'null' ? Number(req.query.customer_id) : null;
  try {
    const [silverOrder, draftContext] = await Promise.all([
      customerId ? queryLatestSilverOrder(customerId, channel) : Promise.resolve(null),
      channel && senderId ? fetchDraftContext(channel, senderId) : Promise.resolve(null)
    ]);
    return res.json({ success: true, data: silverOrder, draft_context: draftContext });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/orders/draft/:customerId
const getDraftOrder = async (req, res) => {
  const channel = req.query.channel ? String(req.query.channel).trim().toLowerCase() : null;
  const senderId = req.query.sender_id ? String(req.query.sender_id).trim() : null;
  try {
    const [silverOrder, draftContext] = await Promise.all([
      queryLatestSilverOrder(req.params.customerId, channel),
      channel && senderId ? fetchDraftContext(channel, senderId) : Promise.resolve(null)
    ]);
    return res.json({ success: true, data: silverOrder, draft_context: draftContext });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/orders?channel=&status=&q=
const getAllOrders = async (req, res) => {
  const channel = req.query.channel ? String(req.query.channel).trim().toLowerCase() : '';
  const status = req.query.status ? String(req.query.status).trim().toLowerCase() : '';
  const q = req.query.q ? String(req.query.q).trim() : '';

  const conditions = [];
  const params = [];
  if (channel && channel !== 'all') { params.push(channel); conditions.push(`o.source_channel = $${params.length}`); }
  if (status && status !== 'all') { params.push(status); conditions.push(`o.status = $${params.length}`); }
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    conditions.push(`(
      o.order_code ILIKE ${p} OR o.shipping_name ILIKE ${p} OR o.shipping_phone ILIKE ${p}
      OR COALESCE(o.tracking_code, '') ILIKE ${p} OR COALESCE(o.vietship_order_id, '') ILIKE ${p}
      OR EXISTS (SELECT 1 FROM order_items oi2 WHERE oi2.order_id = o.id AND (oi2.sku ILIKE ${p} OR oi2.product_name ILIKE ${p}))
    )`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  try {
    const { rows } = await pool.query(`
      SELECT
        o.id, o.order_code, o.source_channel, o.source_order_id, o.customer_id, o.status,
        o.shipping_name, o.shipping_phone, o.shipping_address, o.shipping_city,
        o.total_amount, o.vietship_order_id, o.tracking_code, o.note, o.created_at, o.updated_at,
        COALESCE(
          json_agg(json_build_object('id', oi.id, 'sku', oi.sku, 'name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.price))
          FILTER (WHERE oi.id IS NOT NULL), '[]'::json
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      ${whereClause}
      GROUP BY o.id
      ORDER BY COALESCE(o.updated_at, o.created_at) DESC
      LIMIT 200;
    `, params);
    // Che SĐT trên danh sách tổng để bảo vệ PII; chỉ hiện đủ khi mở chi tiết đơn (GET /api/orders/:orderId)
    const maskedRows = rows.map((r) => (
      r.shipping_phone ? { ...r, shipping_phone: maskPhone(r.shipping_phone) } : r
    ));
    return res.json({ success: true, count: maskedRows.length, data: maskedRows });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/orders/:orderId — Chi tiết 1 đơn hàng (trả SĐT đầy đủ cho nhân viên đã đăng nhập)
const getOrderDetail = async (req, res) => {
  const orderId = Number(req.params.orderId);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ success: false, error: 'Mã đơn hàng không hợp lệ.' });
  }
  try {
    const { rows } = await pool.query(`
      SELECT
        o.id, o.order_code, o.source_channel, o.source_order_id, o.customer_id, o.status,
        o.shipping_name, o.shipping_phone, o.shipping_address, o.shipping_city,
        o.total_amount, o.vietship_order_id, o.tracking_code, o.note, o.created_at, o.updated_at,
        COALESCE(
          json_agg(json_build_object('id', oi.id, 'sku', oi.sku, 'name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.price))
          FILTER (WHERE oi.id IS NOT NULL), '[]'::json
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.id = $1
      GROUP BY o.id
      LIMIT 1;
    `, [orderId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy đơn hàng.' });
    }
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/orders/gold-summary
const getGoldSummary = async (_req, res) => {
  const queryGoldViews = async () => {
    const [byChannelRes, convRateRes, syncRes, custRes] = await Promise.all([
      pool.query('SELECT * FROM v_orders_by_channel;'),
      pool.query('SELECT * FROM v_chat_conversion_rate;'),
      pool.query('SELECT * FROM v_sync_audit_summary;'),
      pool.query('SELECT COUNT(*)::INT AS unique_customers FROM customers;')
    ]);
    return {
      by_channel: byChannelRes.rows,
      chat_conversion: convRateRes.rows,
      sync_audit: syncRes.rows,
      unique_customers: Number(custRes.rows[0]?.unique_customers || 0)
    };
  };

  try {
    let gold;
    try {
      gold = await queryGoldViews();
    } catch (viewErr) {
      if (viewErr.code === '42P01') {
        await pool.query(GOLD_VIEWS_SQL);
        gold = await queryGoldViews();
      } else {
        throw viewErr;
      }
    }

    const totals = gold.by_channel.reduce((acc, r) => ({
      total_orders: acc.total_orders + Number(r.total_orders || 0),
      draft_orders: acc.draft_orders + Number(r.draft_orders || 0),
      processing_orders: acc.processing_orders + Number(r.processing_orders || 0),
      pushed_orders: acc.pushed_orders + Number(r.pushed_orders || 0),
      cancelled_orders: acc.cancelled_orders + Number(r.cancelled_orders || 0),
      gross_revenue: acc.gross_revenue + Number(r.gross_revenue || 0)
    }), { total_orders: 0, draft_orders: 0, processing_orders: 0, pushed_orders: 0, cancelled_orders: 0, gross_revenue: 0 });

    const chatStats = gold.chat_conversion.reduce((acc, r) => ({
      total_conversations: acc.total_conversations + Number(r.total_conversations || 0),
      converted_conversations: acc.converted_conversations + Number(r.converted_conversations || 0)
    }), { total_conversations: 0, converted_conversations: 0 });

    const overallConversionPct = chatStats.total_conversations > 0
      ? Number(((chatStats.converted_conversations * 100) / chatStats.total_conversations).toFixed(1))
      : 0;
    const pushAudit = gold.sync_audit.find((s) => s.action === 'push_to_vietship') || {};

    return res.json({
      success: true,
      data: {
        totals,
        unique_customers: gold.unique_customers,
        overall_conversion_pct: overallConversionPct,
        chat_stats: chatStats,
        vietship_sync: {
          total_attempts: Number(pushAudit.total_attempts || 0),
          success_count: Number(pushAudit.success_count || 0),
          failed_count: Number(pushAudit.failed_count || 0),
          success_rate_pct: Number(pushAudit.success_rate_pct || 0)
        },
        by_channel: gold.by_channel,
        chat_conversion: gold.chat_conversion,
        sync_audit: gold.sync_audit
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  getCatalog,
  queryLatestSilverOrder,
  getDraftContext,
  getDraftOrder,
  getAllOrders,
  getOrderDetail,
  getGoldSummary
};

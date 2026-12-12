const pool = require('../../config/db');
const { STOCK_EXCLUDED_STATUSES_SQL } = require('../../constants/orderStatus');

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
        console.warn('[orderAnalytics] Không thể tính tồn kho live:', dbErr.message);
      }

      const enriched = rawSkus.map((item) => {
        const initialStock = Number(item.initial_stock ?? item.stock ?? 20);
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
    console.warn('[orderAnalytics] Không thể tải catalog:', err.message);
  }
  return res.json({ success: true, count: 0, data: [] });
};

// GET /api/orders/gold-summary — Tổng hợp KPI từ 3 Gold Views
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

module.exports = { getCatalog, getGoldSummary };

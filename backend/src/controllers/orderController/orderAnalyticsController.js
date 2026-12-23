const pool = require('../../config/db');
const { loadLiveInventoryList } = require('../../services/catalogService');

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

  DROP VIEW IF EXISTS v_periodic_revenue;
  CREATE OR REPLACE VIEW v_periodic_revenue AS
  SELECT
    (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE AS report_date,
    DATE_TRUNC('week', created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE AS report_week,
    TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS report_month,
    TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-"Q"Q') AS report_quarter,
    source_channel,
    COUNT(*)::INT AS total_orders,
    COUNT(*) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::INT AS valid_orders,
    COUNT(*) FILTER (WHERE status IN ('cancelled', 'returned'))::INT AS cancelled_orders,
    COALESCE(SUM(total_amount) FILTER (WHERE status NOT IN ('cancelled', 'returned')), 0)::NUMERIC(14, 2) AS net_revenue,
    COALESCE(SUM(discount_amount) FILTER (WHERE status NOT IN ('cancelled', 'returned')), 0)::NUMERIC(14, 2) AS total_discount
  FROM orders
  GROUP BY
    (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE,
    DATE_TRUNC('week', created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE,
    TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM'),
    TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-"Q"Q'),
    source_channel
  ORDER BY report_date DESC, source_channel;
`;

const PERIOD_BUCKET_COLUMN = {
  day: "TO_CHAR(report_date, 'YYYY-MM-DD')",
  week: "TO_CHAR(report_week, 'YYYY-MM-DD')",
  month: 'report_month',
  quarter: 'report_quarter'
};

function sanitizeDateParam(raw, fallbackDate) {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return fallbackDate;
}

const MAX_WEEKLY_SPAN_DAYS = 83; //12 tuần gần nhất

function getDefaultDateRange(period) {
  const now = new Date();
  const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const toStr = vnNow.toISOString().slice(0, 10);
  const daysBack = period === 'quarter' ? 365 : period === 'month' ? 180 : period === 'week' ? MAX_WEEKLY_SPAN_DAYS : 30;
  const fromDt = new Date(vnNow.getTime() - daysBack * 24 * 60 * 60 * 1000);
  return { from: fromDt.toISOString().slice(0, 10), to: toStr };
}

//  12 tuần gần nhất
function clampWeeklyRange(period, fromDate, toDate) {
  if (period !== 'week') return { fromDate, toDate, clamped: false };
  const fromMs = Date.parse(`${fromDate}T00:00:00Z`);
  const toMs = Date.parse(`${toDate}T00:00:00Z`);
  const dayMs = 24 * 60 * 60 * 1000;
  if (Math.round((toMs - fromMs) / dayMs) <= MAX_WEEKLY_SPAN_DAYS) {
    return { fromDate, toDate, clamped: false };
  }
  const minFrom = new Date(toMs - MAX_WEEKLY_SPAN_DAYS * dayMs).toISOString().slice(0, 10);
  return { fromDate: minFrom, toDate, clamped: true };
}

const ALLOWED_ANALYTICS_CHANNELS = new Set(['landing_page', 'facebook', 'zalo', 'shopee', 'tiktok']);

function sanitizeChannelParam(raw) {
  const s = String(raw || 'all').trim().toLowerCase();
  return ALLOWED_ANALYTICS_CHANNELS.has(s) ? s : 'all';
}

function computePreviousRange(fromDate, toDate) {
  const fromMs = Date.parse(`${fromDate}T00:00:00Z`);
  const toMs = Date.parse(`${toDate}T00:00:00Z`);
  const dayMs = 24 * 60 * 60 * 1000;
  const spanDays = Math.max(1, Math.round((toMs - fromMs) / dayMs) + 1);
  const prevTo = new Date(fromMs - dayMs);
  const prevFrom = new Date(fromMs - spanDays * dayMs);
  return {
    prevFrom: prevFrom.toISOString().slice(0, 10),
    prevTo: prevTo.toISOString().slice(0, 10)
  };
}

function calcDeltaPct(current, previous) {
  const prev = Number(previous || 0);
  if (prev <= 0) return null;
  const curr = Number(current || 0);
  return Number((((curr - prev) * 100) / prev).toFixed(1));
}

function csvCell(val) {
  const s = String(val === null || val === undefined ? '' : val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// GET /api/orders/catalog - Đọc trực tiếp 290 SKU + giá + tồn kho live từ bảng inventory_items PostgreSQL
const getCatalog = async (_req, res) => {
  try {
    const items = await loadLiveInventoryList();
    return res.json({ success: true, source: 'postgresql', count: items.length, data: items });
  } catch (err) {
    console.warn('[orderAnalytics] Không thể tải catalog từ PostgreSQL:', err.message);
    return res.status(500).json({ success: false, error: 'Không thể tải danh mục sản phẩm.' });
  }
};

// GET /api/orders/gold-summary - Tổng hợp KPI tầng Gold (doanh thu, chuyển đổi, đồng bộ, tiết kiệm gom kiện & KM)
const getGoldSummary = async (_req, res) => {
  const queryGoldViews = async () => {
    const [byChannelRes, convRateRes, syncRes, custRes] = await Promise.all([
      pool.query('SELECT * FROM v_orders_by_channel;'),
      pool.query('SELECT * FROM v_chat_conversion_rate;'),
      pool.query('SELECT * FROM v_sync_audit_summary;'),
      pool.query('SELECT COUNT(*)::INT AS unique_customers FROM customers;')
    ]);

    let extraStats = { total_discount: 0, consolidated_parcels_saved: 0, promo_orders_count: 0 };
    try {
      const extraRes = await pool.query(`
        SELECT
          COALESCE(SUM(discount_amount) FILTER (WHERE status NOT IN ('cancelled', 'returned')), 0)::NUMERIC(14, 2) AS total_discount,
          COUNT(*) FILTER (WHERE COALESCE(discount_amount, 0) > 0 AND status NOT IN ('cancelled', 'returned'))::INT AS promo_orders_count,
          GREATEST(
            0,
            COUNT(*) FILTER (WHERE tracking_code IS NOT NULL AND status NOT IN ('cancelled', 'returned'))
            - COUNT(DISTINCT tracking_code) FILTER (WHERE tracking_code IS NOT NULL AND status NOT IN ('cancelled', 'returned'))
          )::INT AS consolidated_parcels_saved
        FROM orders;
      `);
      if (extraRes.rows && extraRes.rows[0]) {
        extraStats = {
          total_discount: Number(extraRes.rows[0].total_discount || 0),
          promo_orders_count: Number(extraRes.rows[0].promo_orders_count || 0),
          consolidated_parcels_saved: Number(extraRes.rows[0].consolidated_parcels_saved || 0)
        };
      }
    } catch {
      // Giữ nguyên số mặc định trong môi trường mock test
    }

    return {
      by_channel: byChannelRes.rows,
      chat_conversion: convRateRes.rows,
      sync_audit: syncRes.rows,
      unique_customers: Number(custRes.rows[0]?.unique_customers || 0),
      extra: extraStats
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
        totals: {
          ...totals,
          total_discount: gold.extra.total_discount,
          promo_orders_count: gold.extra.promo_orders_count,
          consolidated_parcels_saved: gold.extra.consolidated_parcels_saved
        },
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

async function fetchPeriodicDataset(period, fromDate, toDate, channel = 'all') {
  const bucketExpr = PERIOD_BUCKET_COLUMN[period] || PERIOD_BUCKET_COLUMN.week;
  const hasChannel = channel !== 'all';
  const baseParams = hasChannel ? [fromDate, toDate, channel] : [fromDate, toDate];
  const viewChannelFilter = hasChannel ? 'AND source_channel = $3' : '';
  const ordersChannelFilter = hasChannel ? 'AND o.source_channel = $3' : '';
  const ordersBareChannelFilter = hasChannel ? 'AND source_channel = $3' : '';
  const { prevFrom, prevTo } = computePreviousRange(fromDate, toDate);
  const prevParams = hasChannel ? [prevFrom, prevTo, channel] : [prevFrom, prevTo];

  const runQueries = async () => {
    const [seriesRes, channelRes, topSkuRes, savingsRes, prevRes] = await Promise.all([
      pool.query(
        `
        SELECT
          ${bucketExpr} AS bucket,
          SUM(total_orders)::INT AS total_orders,
          SUM(valid_orders)::INT AS valid_orders,
          SUM(cancelled_orders)::INT AS cancelled_orders,
          COALESCE(SUM(net_revenue), 0)::NUMERIC(14, 2) AS net_revenue,
          COALESCE(SUM(total_discount), 0)::NUMERIC(14, 2) AS total_discount
        FROM v_periodic_revenue
        WHERE report_date >= $1::DATE AND report_date <= $2::DATE ${viewChannelFilter}
        GROUP BY ${bucketExpr}
        ORDER BY bucket ASC;
        `,
        baseParams
      ),
      pool.query(
        `
        SELECT
          source_channel,
          SUM(total_orders)::INT AS total_orders,
          SUM(valid_orders)::INT AS valid_orders,
          SUM(cancelled_orders)::INT AS cancelled_orders,
          COALESCE(SUM(net_revenue), 0)::NUMERIC(14, 2) AS net_revenue,
          COALESCE(SUM(total_discount), 0)::NUMERIC(14, 2) AS total_discount
        FROM v_periodic_revenue
        WHERE report_date >= $1::DATE AND report_date <= $2::DATE
        GROUP BY source_channel
        ORDER BY net_revenue DESC, total_orders DESC;
        `,
        [fromDate, toDate]
      ),
      pool.query(
        `
        SELECT
          oi.sku,
          MAX(oi.product_name) AS product_name,
          COALESCE(MAX(inv.category), '') AS category,
          SUM(oi.quantity)::INT AS qty_sold,
          COALESCE(SUM(oi.quantity * oi.price), 0)::NUMERIC(14, 2) AS revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        LEFT JOIN inventory_items inv ON inv.sku = oi.sku
        WHERE o.status NOT IN ('cancelled', 'returned', 'draft')
          AND (o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE >= $1::DATE
          AND (o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE <= $2::DATE
          ${ordersChannelFilter}
        GROUP BY oi.sku
        ORDER BY qty_sold DESC, revenue DESC
        LIMIT 10;
        `,
        baseParams
      ),
      pool.query(
        `
        SELECT
          GREATEST(
            0,
            COUNT(*) FILTER (WHERE tracking_code IS NOT NULL AND status NOT IN ('cancelled', 'returned'))
            - COUNT(DISTINCT tracking_code) FILTER (WHERE tracking_code IS NOT NULL AND status NOT IN ('cancelled', 'returned'))
          )::INT AS consolidated_parcels_saved,
          COUNT(DISTINCT customer_id) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::INT AS unique_customers
        FROM orders
        WHERE (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE >= $1::DATE
          AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE <= $2::DATE
          ${ordersBareChannelFilter};
        `,
        baseParams
      ),
      pool.query(
        `
        SELECT
          COUNT(*) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::INT AS valid_orders,
          COALESCE(SUM(total_amount) FILTER (WHERE status NOT IN ('cancelled', 'returned')), 0)::NUMERIC(14, 2) AS net_revenue,
          COUNT(DISTINCT customer_id) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::INT AS unique_customers
        FROM orders
        WHERE (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE >= $1::DATE
          AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE <= $2::DATE
          ${ordersBareChannelFilter};
        `,
        prevParams
      )
    ]);

    const prevRow = prevRes.rows?.[0] || {};
    const prevValid = Number(prevRow.valid_orders || 0);
    const prevRev = Number(prevRow.net_revenue || 0);
    const prevCust = Number(prevRow.unique_customers || 0);

    return {
      series: seriesRes.rows.map((r) => ({
        bucket: String(r.bucket),
        total_orders: Number(r.total_orders || 0),
        valid_orders: Number(r.valid_orders || 0),
        cancelled_orders: Number(r.cancelled_orders || 0),
        net_revenue: Number(r.net_revenue || 0),
        total_discount: Number(r.total_discount || 0)
      })),
      by_channel: channelRes.rows.map((r) => ({
        source_channel: r.source_channel,
        total_orders: Number(r.total_orders || 0),
        valid_orders: Number(r.valid_orders || 0),
        cancelled_orders: Number(r.cancelled_orders || 0),
        net_revenue: Number(r.net_revenue || 0),
        total_discount: Number(r.total_discount || 0)
      })),
      top_skus: topSkuRes.rows.map((r) => ({
        sku: r.sku,
        product_name: r.product_name,
        category: r.category,
        qty_sold: Number(r.qty_sold || 0),
        revenue: Number(r.revenue || 0)
      })),
      consolidated_parcels_saved: Number(savingsRes.rows?.[0]?.consolidated_parcels_saved || 0),
      unique_customers: Number(savingsRes.rows?.[0]?.unique_customers || 0),
      previous_period: {
        from: prevFrom,
        to: prevTo,
        valid_orders: prevValid,
        net_revenue: prevRev,
        avg_order_value: prevValid > 0 ? Math.round(prevRev / prevValid) : 0,
        unique_customers: prevCust
      }
    };
  };

  try {
    return await runQueries();
  } catch (err) {
    if (err.code === '42P01' || err.code === '42703') {
      await pool.query(GOLD_VIEWS_SQL);
      return await runQueries();
    }
    throw err;
  }
}

// GET /api/orders/analytics/periodic?period=week|month|quarter&channel=all|...&from=YYYY-MM-DD&to=YYYY-MM-DD
const getPeriodicAnalytics = async (req, res) => {
  const rawPeriod = String(req.query.period || 'week').trim().toLowerCase();
  const period = PERIOD_BUCKET_COLUMN[rawPeriod] ? rawPeriod : 'week';
  const channel = sanitizeChannelParam(req.query.channel);
  const defaults = getDefaultDateRange(period);
  let fromDate = sanitizeDateParam(req.query.from, defaults.from);
  let toDate = sanitizeDateParam(req.query.to, defaults.to);
  if (fromDate > toDate) [fromDate, toDate] = [toDate, fromDate];
  const clampedInfo = clampWeeklyRange(period, fromDate, toDate);
  fromDate = clampedInfo.fromDate;
  toDate = clampedInfo.toDate;

  try {
    const data = await fetchPeriodicDataset(period, fromDate, toDate, channel);
    const series = period === 'week' && data.series.length > 12 ? data.series.slice(-12) : data.series;
    const summary = series.reduce(
      (acc, r) => ({
        total_orders: acc.total_orders + r.total_orders,
        valid_orders: acc.valid_orders + r.valid_orders,
        cancelled_orders: acc.cancelled_orders + r.cancelled_orders,
        net_revenue: acc.net_revenue + r.net_revenue,
        total_discount: acc.total_discount + r.total_discount
      }),
      { total_orders: 0, valid_orders: 0, cancelled_orders: 0, net_revenue: 0, total_discount: 0 }
    );
    summary.avg_order_value = summary.valid_orders > 0 ? Math.round(summary.net_revenue / summary.valid_orders) : 0;
    summary.consolidated_parcels_saved = data.consolidated_parcels_saved;
    summary.unique_customers = data.unique_customers;

    const prev = data.previous_period;
    const delta_pct = {
      net_revenue_pct: calcDeltaPct(summary.net_revenue, prev.net_revenue),
      valid_orders_pct: calcDeltaPct(summary.valid_orders, prev.valid_orders),
      avg_order_value_pct: calcDeltaPct(summary.avg_order_value, prev.avg_order_value),
      unique_customers_pct: calcDeltaPct(summary.unique_customers, prev.unique_customers)
    };

    return res.json({
      success: true,
      period,
      channel,
      from: fromDate,
      to: toDate,
      weekly_range_clamped: clampedInfo.clamped,
      summary,
      previous_period: prev,
      delta_pct,
      series,
      by_channel: data.by_channel,
      top_skus: data.top_skus
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/orders/analytics/export.csv?period=week|month|quarter&channel=all|...&from=...&to=...
const exportPeriodicCsv = async (req, res) => {
  const rawPeriod = String(req.query.period || 'week').trim().toLowerCase();
  const period = PERIOD_BUCKET_COLUMN[rawPeriod] ? rawPeriod : 'week';
  const channel = sanitizeChannelParam(req.query.channel);
  const defaults = getDefaultDateRange(period);
  let fromDate = sanitizeDateParam(req.query.from, defaults.from);
  let toDate = sanitizeDateParam(req.query.to, defaults.to);
  if (fromDate > toDate) [fromDate, toDate] = [toDate, fromDate];
  const clampedInfo = clampWeeklyRange(period, fromDate, toDate);
  fromDate = clampedInfo.fromDate;
  toDate = clampedInfo.toDate;

  try {
    const data = await fetchPeriodicDataset(period, fromDate, toDate, channel);
    const series = period === 'week' && data.series.length > 12 ? data.series.slice(-12) : data.series;
    const lines = [];
    lines.push(['Ky bao cao', 'Tong don', 'Don hop le', 'Don huy/hoan', 'Doanh thu thuan (VND)', 'Tong giam gia (VND)'].map(csvCell).join(','));
    for (const r of series) {
      lines.push([r.bucket, r.total_orders, r.valid_orders, r.cancelled_orders, r.net_revenue, r.total_discount].map(csvCell).join(','));
    }
    lines.push('');
    lines.push(['Kenh ban hang', 'Tong don', 'Don hop le', 'Don huy/hoan', 'Doanh thu thuan (VND)', 'Tong giam gia (VND)'].map(csvCell).join(','));
    for (const c of data.by_channel) {
      lines.push([c.source_channel, c.total_orders, c.valid_orders, c.cancelled_orders, c.net_revenue, c.total_discount].map(csvCell).join(','));
    }
    lines.push('');
    lines.push(['Top SKU', 'Ten san pham', 'Danh muc', 'So luong ban', 'Doanh thu (VND)'].map(csvCell).join(','));
    for (const s of data.top_skus) {
      lines.push([s.sku, s.product_name, s.category, s.qty_sold, s.revenue].map(csvCell).join(','));
    }

    const csvContent = `\uFEFF${lines.join('\r\n')}\r\n`;
    const chSuffix = channel !== 'all' ? `_${channel}` : '';
    const filename = `gomdon_thong_ke_${period}${chSuffix}_${fromDate}_den_${toDate}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  getCatalog,
  getGoldSummary,
  getPeriodicAnalytics,
  exportPeriodicCsv
};

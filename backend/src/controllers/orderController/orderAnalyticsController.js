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

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_WEEKLY_BUCKETS = 12;
const MAX_WEEKLY_SPAN_DAYS = MAX_WEEKLY_BUCKETS * 7 - 1; // 12 tuần đầy đủ (T2 -> CN = 83 ngày)

const CHANNEL_LABELS_VI = {
  landing_page: 'Web Storefront',
  facebook: 'Facebook',
  zalo: 'Zalo',
  shopee: 'Shopee',
  tiktok: 'TikTok Shop'
};

const CATEGORY_LABELS_VI = {
  shirt: 'Áo thun / Jersey',
  hoodie: 'Hoodie',
  jacket: 'Áo khoác',
  longsleeve: 'Áo dài tay'
};

const PERIOD_LABELS_VI = {
  day: 'Theo Ngày',
  week: 'Theo Tuần',
  month: 'Theo Tháng',
  quarter: 'Theo Quý'
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function parseIsoDateUtc(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDateUtc(dt) {
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function addDaysIso(iso, deltaDays) {
  const dt = parseIsoDateUtc(iso);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return toIsoDateUtc(dt);
}

function formatDateVn(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return String(iso || '');
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function getTodayVnIso() {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return vnNow.toISOString().slice(0, 10);
}

function getIsoWeekStart(iso) {
  const dt = parseIsoDateUtc(iso);
  const dow = dt.getUTCDay(); // 0=CN, 1=T2 ... 6=T7
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diffToMon);
  return toIsoDateUtc(dt);
}

function getIsoWeekEnd(iso) {
  return addDaysIso(getIsoWeekStart(iso), 6);
}

function getMonthStart(iso) {
  const [y, m] = iso.split('-').map(Number);
  return `${y}-${pad2(m)}-01`;
}

function getMonthEnd(iso) {
  const [y, m] = iso.split('-').map(Number);
  return toIsoDateUtc(new Date(Date.UTC(y, m, 0)));
}

function getQuarterBounds(iso) {
  const [y, m] = iso.split('-').map(Number);
  const q = Math.floor((m - 1) / 3) + 1;
  const startM = (q - 1) * 3 + 1;
  const endM = startM + 2;
  return {
    year: y,
    quarter: q,
    start: `${y}-${pad2(startM)}-01`,
    end: toIsoDateUtc(new Date(Date.UTC(y, endM, 0)))
  };
}

function addMonthsToStart(year, month1Based, deltaMonths) {
  const total = year * 12 + (month1Based - 1) + deltaMonths;
  const ny = Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12 + 1;
  return `${ny}-${pad2(nm)}-01`;
}

// Chuẩn hóa khoảng ngày mặc định khớp đúng biên cuối tuần (CN), cuối tháng (28/29/30/31) và cuối quý
function getDefaultDateRange(period) {
  const today = getTodayVnIso();
  const [y, m] = today.split('-').map(Number);

  if (period === 'week') {
    const endSun = getIsoWeekEnd(today);
    const startMon = addDaysIso(getIsoWeekStart(today), -(MAX_WEEKLY_BUCKETS - 1) * 7);
    return { from: startMon, to: endSun };
  }
  if (period === 'month') {
    const endMonth = getMonthEnd(today);
    const startMonth = addMonthsToStart(y, m, -5); // 6 tháng gần nhất trọn tháng
    return { from: startMonth, to: endMonth };
  }
  if (period === 'quarter') {
    const curQ = getQuarterBounds(today);
    const curStartM = (curQ.quarter - 1) * 3 + 1;
    const startQ = addMonthsToStart(curQ.year, curStartM, -9); // 4 quý gần nhất trọn quý
    return { from: startQ, to: curQ.end };
  }
  return { from: addDaysIso(today, -29), to: today };
}

// Chuẩn hóa biên ngày truy vấn theo đúng loại kỳ (tuần: T2->CN, tháng: 01->cuối tháng, quý: đầu quý->cuối quý)
function alignRangeToPeriod(period, fromDate, toDate) {
  if (period === 'week') {
    const alignedTo = getIsoWeekEnd(toDate);
    let alignedFrom = getIsoWeekStart(fromDate);
    const spanDays = Math.round((parseIsoDateUtc(alignedTo) - parseIsoDateUtc(alignedFrom)) / DAY_MS);
    let clamped = false;
    if (spanDays > MAX_WEEKLY_SPAN_DAYS) {
      alignedFrom = addDaysIso(alignedTo, -MAX_WEEKLY_SPAN_DAYS);
      clamped = true;
    }
    return { fromDate: alignedFrom, toDate: alignedTo, clamped };
  }
  if (period === 'month') {
    return { fromDate: getMonthStart(fromDate), toDate: getMonthEnd(toDate), clamped: false };
  }
  if (period === 'quarter') {
    return {
      fromDate: getQuarterBounds(fromDate).start,
      toDate: getQuarterBounds(toDate).end,
      clamped: false
    };
  }
  return { fromDate, toDate, clamped: false };
}

function getBucketBounds(period, bucket) {
  const s = String(bucket || '').trim();
  if (period === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const start = getIsoWeekStart(s);
    return { period_start: start, period_end: addDaysIso(start, 6) };
  }
  if (period === 'month' && /^\d{4}-\d{2}$/.test(s)) {
    const start = `${s}-01`;
    return { period_start: start, period_end: getMonthEnd(start) };
  }
  if (period === 'quarter' && /^(\d{4})-Q([1-4])$/.test(s)) {
    const [, yStr, qStr] = s.match(/^(\d{4})-Q([1-4])$/);
    const y = Number(yStr);
    const q = Number(qStr);
    const startM = (q - 1) * 3 + 1;
    const endM = startM + 2;
    return {
      period_start: `${y}-${pad2(startM)}-01`,
      period_end: toIsoDateUtc(new Date(Date.UTC(y, endM, 0)))
    };
  }
  return { period_start: s, period_end: s };
}

function formatBucketReportLabel(period, bucket, periodStart, periodEnd) {
  if (period === 'week' && /^\d{4}-\d{2}-\d{2}$/.test(periodStart) && /^\d{4}-\d{2}-\d{2}$/.test(periodEnd)) {
    const [y1, m1, d1] = periodStart.split('-');
    const [y2, m2, d2] = periodEnd.split('-');
    if (y1 === y2 && m1 === m2) return `Tuần ${d1}-${d2}/${m1}/${y1}`;
    if (y1 === y2) return `Tuần ${d1}/${m1}-${d2}/${m2}/${y1}`;
    return `Tuần ${d1}/${m1}/${y1}-${d2}/${m2}/${y2}`;
  }
  if (period === 'month' && /^\d{4}-\d{2}$/.test(bucket)) {
    const [y, m] = bucket.split('-');
    return `Tháng ${Number(m)}/${y}`;
  }
  if (period === 'quarter' && /^(\d{4})-Q([1-4])$/.test(bucket)) {
    const [, y, q] = bucket.match(/^(\d{4})-Q([1-4])$/);
    return `Quý ${q}/${y}`;
  }
  return formatDateVn(bucket);
}

// Điền đầy đủ các mốc kỳ liên tục trong [fromDate, toDate] để biểu đồ & báo cáo không bị đứt đoạn
function buildCompleteSeries(period, fromDate, toDate, rawRows) {
  const byBucket = new Map();
  for (const r of rawRows) {
    byBucket.set(String(r.bucket), r);
  }

  const buckets = [];
  if (period === 'week') {
    let cur = getIsoWeekStart(fromDate);
    const endStart = getIsoWeekStart(toDate);
    let guard = 0;
    while (cur <= endStart && guard < MAX_WEEKLY_BUCKETS) {
      buckets.push(cur);
      cur = addDaysIso(cur, 7);
      guard += 1;
    }
  } else if (period === 'month') {
    const [sy, sm] = fromDate.split('-').map(Number);
    const [ey, em] = toDate.split('-').map(Number);
    let total = sy * 12 + (sm - 1);
    const endTotal = ey * 12 + (em - 1);
    let guard = 0;
    while (total <= endTotal && guard < 60) {
      const y = Math.floor(total / 12);
      const m = (total % 12) + 1;
      buckets.push(`${y}-${pad2(m)}`);
      total += 1;
      guard += 1;
    }
  } else if (period === 'quarter') {
    const sq = getQuarterBounds(fromDate);
    const eq = getQuarterBounds(toDate);
    let total = sq.year * 4 + (sq.quarter - 1);
    const endTotal = eq.year * 4 + (eq.quarter - 1);
    let guard = 0;
    while (total <= endTotal && guard < 24) {
      const y = Math.floor(total / 4);
      const q = (total % 4) + 1;
      buckets.push(`${y}-Q${q}`);
      total += 1;
      guard += 1;
    }
  } else {
    for (const r of rawRows) buckets.push(String(r.bucket));
  }

  // Nếu dữ liệu có bucket trùng khớp thì ghép; nếu không có bất kỳ bản ghi nào thì vẫn giữ đủ mốc 0
  return buckets.map((bucket) => {
    const row = byBucket.get(bucket);
    const { period_start, period_end } = getBucketBounds(period, bucket);
    return {
      bucket,
      period_start,
      period_end,
      period_label: formatBucketReportLabel(period, bucket, period_start, period_end),
      total_orders: Number(row?.total_orders || 0),
      valid_orders: Number(row?.valid_orders || 0),
      cancelled_orders: Number(row?.cancelled_orders || 0),
      net_revenue: Number(row?.net_revenue || 0),
      total_discount: Number(row?.total_discount || 0)
    };
  });
}

const ALLOWED_ANALYTICS_CHANNELS = new Set(['landing_page', 'facebook', 'zalo', 'shopee', 'tiktok']);

function sanitizeChannelParam(raw) {
  const s = String(raw || 'all').trim().toLowerCase();
  return ALLOWED_ANALYTICS_CHANNELS.has(s) ? s : 'all';
}

function computePreviousRange(period, fromDate, toDate) {
  if (period === 'month') {
    const [sy, sm] = fromDate.split('-').map(Number);
    const [ey, em] = toDate.split('-').map(Number);
    const months = Math.max(1, (ey - sy) * 12 + (em - sm) + 1);
    const prevFrom = addMonthsToStart(sy, sm, -months);
    const prevToStart = addMonthsToStart(sy, sm, -1);
    return { prevFrom, prevTo: getMonthEnd(prevToStart) };
  }
  if (period === 'quarter') {
    const sq = getQuarterBounds(fromDate);
    const eq = getQuarterBounds(toDate);
    const quarters = Math.max(1, (eq.year - sq.year) * 4 + (eq.quarter - sq.quarter) + 1);
    const startM = (sq.quarter - 1) * 3 + 1;
    const prevFrom = addMonthsToStart(sq.year, startM, -quarters * 3);
    const prevEndMonthStart = addMonthsToStart(sq.year, startM, -1);
    return { prevFrom, prevTo: getMonthEnd(prevEndMonthStart) };
  }
  const fromMs = parseIsoDateUtc(fromDate).getTime();
  const toMs = parseIsoDateUtc(toDate).getTime();
  const spanDays = Math.max(1, Math.round((toMs - fromMs) / DAY_MS) + 1);
  return {
    prevFrom: toIsoDateUtc(new Date(fromMs - spanDays * DAY_MS)),
    prevTo: toIsoDateUtc(new Date(fromMs - DAY_MS))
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
  const { prevFrom, prevTo } = computePreviousRange(period, fromDate, toDate);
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

    const rawSeries = seriesRes.rows.map((r) => ({
      bucket: String(r.bucket),
      total_orders: Number(r.total_orders || 0),
      valid_orders: Number(r.valid_orders || 0),
      cancelled_orders: Number(r.cancelled_orders || 0),
      net_revenue: Number(r.net_revenue || 0),
      total_discount: Number(r.total_discount || 0)
    }));

    return {
      series: buildCompleteSeries(period, fromDate, toDate, rawSeries),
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

function summarizeSeries(series) {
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
  return summary;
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
  const aligned = alignRangeToPeriod(period, fromDate, toDate);
  fromDate = aligned.fromDate;
  toDate = aligned.toDate;

  try {
    const data = await fetchPeriodicDataset(period, fromDate, toDate, channel);
    const series = period === 'week' && data.series.length > MAX_WEEKLY_BUCKETS ? data.series.slice(-MAX_WEEKLY_BUCKETS) : data.series;
    const summary = summarizeSeries(series);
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
      weekly_range_clamped: aligned.clamped,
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
  const aligned = alignRangeToPeriod(period, fromDate, toDate);
  fromDate = aligned.fromDate;
  toDate = aligned.toDate;

  try {
    const data = await fetchPeriodicDataset(period, fromDate, toDate, channel);
    const series = period === 'week' && data.series.length > MAX_WEEKLY_BUCKETS ? data.series.slice(-MAX_WEEKLY_BUCKETS) : data.series;
    const summary = summarizeSeries(series);
    const channelLabel = channel === 'all' ? 'Tất cả 5 kênh' : (CHANNEL_LABELS_VI[channel] || channel);
    const rangeVn = `${formatDateVn(fromDate)} - ${formatDateVn(toDate)}`;
    const totalChannelRev = data.by_channel.reduce((acc, c) => acc + c.net_revenue, 0);
    const channelTotals = data.by_channel.reduce(
      (acc, c) => ({
        total_orders: acc.total_orders + c.total_orders,
        valid_orders: acc.valid_orders + c.valid_orders,
        cancelled_orders: acc.cancelled_orders + c.cancelled_orders,
        net_revenue: acc.net_revenue + c.net_revenue,
        total_discount: acc.total_discount + c.total_discount
      }),
      { total_orders: 0, valid_orders: 0, cancelled_orders: 0, net_revenue: 0, total_discount: 0 }
    );

    const lines = [];
    lines.push(['BÁO CÁO THỐNG KÊ DOANH THU ĐỊNH KỲ - GOMDON HUB'].map(csvCell).join(','));
    lines.push(['Loại kỳ', PERIOD_LABELS_VI[period] || period, 'Kênh lọc', channelLabel, 'Khoảng thời gian', rangeVn].map(csvCell).join(','));
    lines.push([
      'Tổng doanh thu thuần (VNĐ)', summary.net_revenue,
      'Tổng đơn hợp lệ', summary.valid_orders,
      'Giá trị đơn trung bình - AOV (VNĐ)', summary.avg_order_value
    ].map(csvCell).join(','));
    lines.push('');

    lines.push(['1. DOANH THU THEO KỲ'].map(csvCell).join(','));
    lines.push([
      'Kỳ báo cáo',
      'Từ ngày - Đến ngày',
      'Tổng đơn',
      'Đơn hợp lệ',
      'Đơn hủy/hoàn',
      'Doanh thu thuần (VNĐ)',
      'Tổng giảm giá (VNĐ)',
      'AOV (VNĐ)'
    ].map(csvCell).join(','));
    for (const r of series) {
      const rowAov = r.valid_orders > 0 ? Math.round(r.net_revenue / r.valid_orders) : 0;
      const periodSpan = `${formatDateVn(r.period_start)} - ${formatDateVn(r.period_end)}`;
      lines.push([
        r.period_label,
        periodSpan,
        r.total_orders,
        r.valid_orders,
        r.cancelled_orders,
        r.net_revenue,
        r.total_discount,
        rowAov
      ].map(csvCell).join(','));
    }
    lines.push([
      'TỔNG CỘNG',
      rangeVn,
      summary.total_orders,
      summary.valid_orders,
      summary.cancelled_orders,
      summary.net_revenue,
      summary.total_discount,
      summary.avg_order_value
    ].map(csvCell).join(','));
    lines.push('');

    lines.push(['2. CƠ CẤU DOANH THU THEO 5 KÊNH BÁN'].map(csvCell).join(','));
    lines.push([
      'Kênh bán hàng',
      'Tổng đơn',
      'Đơn hợp lệ',
      'Đơn hủy/hoàn',
      'Doanh thu thuần (VNĐ)',
      'Tổng giảm giá (VNĐ)',
      'Tỷ trọng (%)'
    ].map(csvCell).join(','));
    for (const c of data.by_channel) {
      const sharePct = totalChannelRev > 0 ? Number(((c.net_revenue * 100) / totalChannelRev).toFixed(1)) : 0;
      lines.push([
        CHANNEL_LABELS_VI[c.source_channel] || c.source_channel,
        c.total_orders,
        c.valid_orders,
        c.cancelled_orders,
        c.net_revenue,
        c.total_discount,
        sharePct
      ].map(csvCell).join(','));
    }
    lines.push([
      'TỔNG CỘNG',
      channelTotals.total_orders,
      channelTotals.valid_orders,
      channelTotals.cancelled_orders,
      channelTotals.net_revenue,
      channelTotals.total_discount,
      totalChannelRev > 0 ? 100 : 0
    ].map(csvCell).join(','));
    lines.push('');

    lines.push(['3. TOP 10 SẢN PHẨM (SKU) BÁN CHẠY'].map(csvCell).join(','));
    lines.push(['STT', 'Mã SKU', 'Tên sản phẩm', 'Danh mục', 'Số lượng bán', 'Doanh thu (VNĐ)'].map(csvCell).join(','));
    data.top_skus.forEach((s, idx) => {
      lines.push([
        idx + 1,
        s.sku,
        s.product_name,
        CATEGORY_LABELS_VI[s.category] || s.category || '-',
        s.qty_sold,
        s.revenue
      ].map(csvCell).join(','));
    });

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

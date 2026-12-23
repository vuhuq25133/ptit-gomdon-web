const pool = require('../../config/db');
const { ACTIVE_STATUSES_SQL } = require('../../constants/orderStatus');
const { fetchDraftContext } = require('../../services/draftContextService');
const { maskPhone } = require('../../utils/maskPhone');
const { buildOrdersListQuery } = require('./orderQueryBuilder');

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
      o.subtotal_amount, o.discount_amount, o.promotion_code,
      o.total_amount, o.vietship_order_id, o.tracking_code, o.note, o.created_at,
      wf.status AS warehouse_status, wf.warehouse_code,
      (
        SELECT COUNT(*)::int FROM orders o2
        WHERE o2.customer_id = o.customer_id AND o2.status NOT IN ('cancelled', 'returned')
      ) AS customer_order_count,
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
    LEFT JOIN warehouse_fulfillments wf ON wf.order_id = o.id
    WHERE o.customer_id = $1 ${channelClause} AND o.status IN (${ACTIVE_STATUSES_SQL})
    GROUP BY o.id, wf.status, wf.warehouse_code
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

// GET /api/orders?channel=&status=&q=&searchBy=&sortBy=&sortDir=&page=&limit=
const getAllOrders = async (req, res) => {
  const {
    whereClause, params, queryParams, limitIdx, offsetIdx,
    sortBy, sortExpr, sortDir, page, limit, offset
  } = buildOrdersListQuery(req.query);

  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*) OVER()::int AS _total_count,
        o.id, o.order_code, o.source_channel, o.source_order_id, o.customer_id, o.status,
        o.shipping_name, o.shipping_phone, o.shipping_address, o.shipping_city,
        o.subtotal_amount, o.discount_amount, o.promotion_code,
        o.total_amount, o.vietship_order_id, o.tracking_code, o.note, o.created_at, o.updated_at,
        wf.status AS warehouse_status, wf.warehouse_code, wf.package_weight_gram, wf.packed_at, wf.handed_over_at,
        (
          SELECT COUNT(*)::int FROM orders o2
          WHERE o2.customer_id = o.customer_id AND o2.status NOT IN ('draft', 'cancelled', 'returned')
        ) AS customer_order_count,
        COALESCE(
          json_agg(json_build_object('id', oi.id, 'sku', oi.sku, 'name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.price))
          FILTER (WHERE oi.id IS NOT NULL), '[]'::json
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN warehouse_fulfillments wf ON wf.order_id = o.id
      ${whereClause}
      GROUP BY o.id, wf.status, wf.warehouse_code, wf.package_weight_gram, wf.packed_at, wf.handed_over_at
      ORDER BY ${sortExpr} ${sortDir}, o.id DESC
      LIMIT $${limitIdx} OFFSET $${offsetIdx};
    `, queryParams);

    let total = rows.length > 0 && rows[0]._total_count !== undefined
      ? Number(rows[0]._total_count)
      : rows.length;

    if (rows.length === 0 && offset > 0) {
      const cntRes = await pool.query(`SELECT COUNT(*)::int AS total FROM orders o ${whereClause};`, params);
      total = Number(cntRes.rows[0]?.total || 0);
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const maskedRows = rows.map((r) => {
      const { _total_count, ...clean } = r;
      return clean.shipping_phone ? { ...clean, shipping_phone: maskPhone(clean.shipping_phone) } : clean;
    });

    return res.json({
      success: true,
      count: maskedRows.length,
      total,
      page,
      limit,
      totalPages,
      sortBy,
      sortDir: sortDir.toLowerCase(),
      pagination: { page, limit, total, totalPages },
      data: maskedRows
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/orders/:orderId - Chi tiết 1 đơn hàng (trả SĐT đầy đủ cho nhân viên đã đăng nhập)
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
        o.subtotal_amount, o.discount_amount, o.promotion_code,
        o.total_amount, o.vietship_order_id, o.tracking_code, o.note, o.created_at, o.updated_at,
        wf.status AS warehouse_status, wf.warehouse_code, wf.package_weight_gram, wf.packer_name,
        wf.note AS warehouse_note, wf.packed_at, wf.handed_over_at,
        (
          SELECT COUNT(*)::int FROM orders o2
          WHERE o2.customer_id = o.customer_id AND o2.status NOT IN ('draft', 'cancelled', 'returned')
        ) AS customer_order_count,
        COALESCE(
          json_agg(json_build_object('id', oi.id, 'sku', oi.sku, 'name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.price))
          FILTER (WHERE oi.id IS NOT NULL), '[]'::json
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN warehouse_fulfillments wf ON wf.order_id = o.id
      WHERE o.id = $1
      GROUP BY o.id, wf.status, wf.warehouse_code, wf.package_weight_gram, wf.packer_name, wf.note, wf.packed_at, wf.handed_over_at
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

module.exports = {
  queryLatestSilverOrder,
  getDraftContext,
  getDraftOrder,
  getAllOrders,
  getOrderDetail
};

const pool = require('../../config/db');
const { getMiddlewareBaseUrl, buildMiddlewareHeaders } = require('../../services/middlewareClient');

// POST /api/orders/:orderId/express-push (alias /:orderId/push-vietship) - Đẩy Hỏa tốc ngoài khung giờ Cut-off
const expressPushOrder = async (req, res) => {
  const { orderId } = req.params;
  try {
    const { rows } = await pool.query(`
      SELECT id, order_code, source_channel, customer_id, status,
             shipping_name, shipping_phone, shipping_address, shipping_city,
             total_amount, vietship_order_id, tracking_code, note
      FROM orders
      WHERE id = $1 AND status IN ('processing', 'dispatching', 'pushed_to_vietship')
      LIMIT 1;
    `, [orderId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy đơn hàng ở trạng thái Chờ gom đợt để đẩy Hỏa tốc.' });
    }

    const orderRecord = rows[0];
    let result = { success: false, error: 'Chưa kết nối Middleware/VietShip' };
    try {
      const resp = await fetch(`${getMiddlewareBaseUrl()}/internal/orders/${encodeURIComponent(orderRecord.order_code)}/express-push`, {
        method: 'POST',
        headers: buildMiddlewareHeaders({ 'Content-Type': 'application/json' }),
        signal: AbortSignal.timeout(5000)
      });
      result = await resp.json();
    } catch (err) {
      result = { success: false, error: `Middleware/VietShip chưa phản hồi (${err.message})` };
    }

    if (result?.success) {
      orderRecord.status = 'pushed_to_vietship';
      orderRecord.vietship_order_id = result.vietship_order_id || orderRecord.vietship_order_id;
      orderRecord.tracking_code = result.tracking_code || orderRecord.tracking_code;
    }

    const meta = {
      vietship_synced: Boolean(result?.success),
      vietship_error: result && !result.success ? (result.error || result.detail || 'Đẩy VietShip thất bại') : null,
      conflict: Boolean(result?.conflict),
      notification_queued: Boolean(result?.notification_queued),
      customer_notified: Boolean(result && (result.notification_queued || result.customer_notified))
    };

    if (meta.conflict) {
      return res.status(409).json({ success: false, ...meta, error: meta.vietship_error, data: orderRecord });
    }
    return res.json({ success: meta.vietship_synced, ...meta, data: orderRecord });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/orders/batch/summary - Tóm tắt các đơn MXH chờ gom đợt & dự kiến gộp kiện
const getPendingBatchSummary = async (_req, res) => {
  try {
    const resp = await fetch(`${getMiddlewareBaseUrl()}/internal/batches/pending-summary`, {
      headers: buildMiddlewareHeaders(),
      signal: AbortSignal.timeout(4000)
    });
    return res.status(resp.status).json(await resp.json());
  } catch (err) {
    return res.status(503).json({ success: false, error: `Chưa kết nối dịch vụ gom đợt (${err.message})` });
  }
};

// POST /api/orders/batch/dispatch - Kích hoạt Gom & Đẩy đợt vận chuyển ngay
const dispatchPendingBatch = async (req, res) => {
  try {
    const resp = await fetch(`${getMiddlewareBaseUrl()}/internal/batches/dispatch`, {
      method: 'POST',
      headers: buildMiddlewareHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ trigger: req.body?.trigger || 'manual' }),
      signal: AbortSignal.timeout(10000)
    });
    return res.status(resp.status).json(await resp.json());
  } catch (err) {
    return res.status(503).json({ success: false, error: `Chưa kết nối dịch vụ gom đợt (${err.message})` });
  }
};

module.exports = { expressPushOrder, getPendingBatchSummary, dispatchPendingBatch };

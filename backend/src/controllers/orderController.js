const pool = require('../config/db');
const { sendSystemNotificationToCustomer } = require('./messageController');

/**
 * GET /api/orders/catalog
 * Lấy danh sách SKU chuẩn tập trung (Single Source of Truth) trực tiếp từ Python Middleware
 * (`/inbound/landing-page/catalog` đọc từ `app/core/catalog.py`) — không cần tạo thêm bảng phụ.
 */
const getCatalog = async (req, res) => {
  try {
    const mwUrl = process.env.MIDDLEWARE_URL || 'http://127.0.0.1:8000';
    const resp = await fetch(`${mwUrl}/inbound/landing-page/catalog`);
    const json = await resp.json();

    let rawSkus = [];
    if (json && Array.isArray(json.skus) && json.skus.length > 0) {
      rawSkus = json.skus;
    } else {
      const baseList = json?.base_products || json?.models;
      if (json && Array.isArray(baseList)) {
        const defaultSizes = Array.isArray(json.sizes) ? json.sizes : ['S', 'M', 'L', 'XL', 'XXL'];
        for (const m of baseList) {
          const sizes = Array.isArray(m.sizes) ? m.sizes : defaultSizes;
          for (const sz of sizes) {
            rawSkus.push({
              sku: `${m.code}-${sz}`,
              name: `${m.name} - Size ${sz}`,
              base_name: m.name,
              category: m.type || m.category || '',
              size: sz,
              price: Number(m.price || 250000),
              stock: 20,
            });
          }
        }
      }
    }

    if (rawSkus.length > 0) {
      // Tính tồn kho thực tế trực tiếp từ bảng orders & order_items (không cần thêm bảng DB mới)
      const usageMap = {};
      try {
        const { rows } = await pool.query(`
          SELECT
            oi.sku,
            COALESCE(SUM(CASE WHEN o.status IN ('processing', 'pushed_to_vietship') THEN oi.quantity ELSE 0 END), 0)::int AS sold_qty,
            COALESCE(SUM(CASE WHEN o.status = 'draft' THEN oi.quantity ELSE 0 END), 0)::int AS reserved_qty
          FROM order_items oi
          JOIN orders o ON o.id = oi.order_id
          WHERE o.status IN ('draft', 'processing', 'pushed_to_vietship')
          GROUP BY oi.sku;
        `);
        for (const r of rows) {
          usageMap[r.sku] = { sold_qty: Number(r.sold_qty || 0), reserved_qty: Number(r.reserved_qty || 0) };
        }
      } catch (dbErr) {
        console.warn('[orderController] Không thể tính tồn kho live từ DB:', dbErr.message);
      }

      const enriched = rawSkus.map((item) => {
        const initialStock = Number(item.stock ?? 20);
        const usage = usageMap[item.sku] || { sold_qty: 0, reserved_qty: 0 };
        const availableStock = Math.max(0, initialStock - usage.sold_qty);
        return {
          ...item,
          initial_stock: initialStock,
          sold_qty: usage.sold_qty,
          reserved_qty: usage.reserved_qty,
          available_stock: availableStock,
        };
      });

      return res.json({ success: true, count: enriched.length, data: enriched });
    }
  } catch (err) {
    console.warn('[orderController] Không thể tải catalog từ Middleware:', err.message);
  }

  return res.json({ success: true, count: 0, data: [] });
};

/**
 * GET /api/orders/draft/:customerId?channel=facebook|zalo
 * Lấy đơn nháp mới nhất của khách đúng theo kênh hội thoại đang mở (cho Cột 3 - Task A.3).
 */
const getDraftOrder = async (req, res) => {
  const { customerId } = req.params;
  const channel = req.query.channel ? String(req.query.channel).trim().toLowerCase() : null;

  try {
    const params = [customerId];
    let channelClause = '';
    if (channel) {
      params.push(channel);
      channelClause = `AND o.source_channel = $${params.length}`;
    }

    const { rows } = await pool.query(`
      SELECT
        o.id,
        o.order_code,
        o.source_channel,
        o.status,
        o.shipping_name,
        o.shipping_phone,
        o.shipping_address,
        o.shipping_city,
        o.total_amount,
        o.vietship_order_id,
        o.tracking_code,
        o.note,
        o.created_at,
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'sku', oi.sku,
              'name', oi.product_name,
              'product_name', oi.product_name,
              'quantity', oi.quantity,
              'unit_price', oi.price,
              'price', oi.price,
              'total_price', (oi.quantity * oi.price)
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'::json
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.customer_id = $1
        ${channelClause}
        AND o.status IN ('draft', 'processing', 'pushed_to_vietship')
      GROUP BY o.id
      ORDER BY 
        (CASE WHEN o.status = 'draft' THEN 0 ELSE 1 END),
        COALESCE(o.updated_at, o.created_at) DESC
      LIMIT 1;
    `, params);

    if (rows.length === 0) {
      return res.json({ success: true, data: null });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('[orderController] getDraftOrder lỗi:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Helper: Gọi FastAPI nội bộ đẩy đơn hàng sang VietShip (có timeout 4.5s chống treo)
 * và tự động nhắn báo mã vận đơn VNPOST_... về FB/Zalo khách (Task B.1 + B.2).
 */
const syncOrderWithVietshipAndNotify = async (orderRecord) => {
  const mwUrl = process.env.MIDDLEWARE_URL || 'http://127.0.0.1:8000';
  let vietshipResult = { success: false, error: 'Chưa kết nối VietShip' };

  try {
    const stRes = await fetch(
      `${mwUrl}/internal/orders/${encodeURIComponent(orderRecord.order_code)}/push-vietship`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(4500)
      }
    );
    vietshipResult = await stRes.json();
  } catch (stErr) {
    console.warn(`[VietShip Sync] Không thể đẩy đơn ${orderRecord.order_code}:`, stErr.message);
    vietshipResult = { success: false, error: `Middleware/VietShip chưa phản hồi (${stErr.message})` };
  }

  let customerNotified = false;
  if (vietshipResult && vietshipResult.success) {
    orderRecord.status = 'pushed_to_vietship';
    orderRecord.vietship_order_id = vietshipResult.vietship_order_id || orderRecord.vietship_order_id;
    orderRecord.tracking_code = vietshipResult.tracking_code || orderRecord.tracking_code;

    // Task B.2: Chỉ nhắn báo khách nếu đây là lần đẩy thành công mới (chống nhắn lặp nếu already_pushed)
    if (!vietshipResult.already_pushed && ['facebook', 'zalo'].includes(orderRecord.source_channel)) {
      const formattedTotal = Number(orderRecord.total_amount || 0).toLocaleString('vi-VN');
      const addrLine = [orderRecord.shipping_address, orderRecord.shipping_city]
        .filter((part) => part && !String(part).includes('Chưa rõ'))
        .join(', ');
      const notifyText =
        `✅ Shop đã xác nhận đơn hàng ${orderRecord.order_code} (${formattedTotal}đ) và bàn giao đơn vị vận chuyển.\n` +
        `📦 Mã vận đơn: ${orderRecord.tracking_code}\n` +
        (addrLine ? `📍 Giao đến: ${addrLine}\n` : '') +
        `Cảm ơn bạn đã ủng hộ shop!`;

      const notifyRes = await sendSystemNotificationToCustomer(
        orderRecord.customer_id,
        orderRecord.source_channel,
        notifyText,
        `NOTIFY_TRACK_${orderRecord.order_code}`
      );
      customerNotified = Boolean(notifyRes.notified);
    }
  }

  return {
    vietship_synced: Boolean(vietshipResult && vietshipResult.success),
    vietship_error: vietshipResult && !vietshipResult.success ? vietshipResult.error : null,
    customer_notified: customerNotified
  };
};

/**
 * POST /api/orders/:orderId/confirm  (Task 2.6 + Task B.1 & B.2)
 * 1. Bọc Transaction BEGIN...COMMIT & khóa `WHERE id = $7 AND status = 'draft'` chống bấm đúp / hỏng dữ liệu.
 * 2. Tự động tính lại `total_amount` từ `order_items` trong cùng transaction.
 * 3. Đẩy đơn sang VietShip lấy mã `ST_...` & `VNPOST_...` (ghi `sync_audit_logs`).
 * 4. Nếu đẩy VietShip thành công -> tự nhắn báo mã vận đơn ngược về FB/Zalo khách & lưu vào Cột 2.
 */
const confirmOrder = async (req, res) => {
  const { orderId } = req.params;
  const {
    shipping_name,
    shipping_phone,
    shipping_address,
    shipping_city,
    note,
    items
  } = req.body || {};

  const client = await pool.connect();
  let confirmedOrder = null;

  try {
    await client.query('BEGIN');

    // Khóa chỉ cho phép chốt khi đơn đang ở trạng thái 'draft' (chống bấm đúp gửi 2 lần sang VietShip / nhắn 2 lần cho khách)
    const updateRes = await client.query(`
      UPDATE orders
      SET
        shipping_name = COALESCE($1, shipping_name),
        shipping_phone = COALESCE($2, shipping_phone),
        shipping_address = COALESCE($3, shipping_address),
        shipping_city = COALESCE($4, shipping_city),
        note = COALESCE($5, note),
        status = 'processing',
        updated_at = NOW()
      WHERE id = $6 AND status = 'draft'
      RETURNING id, order_code, source_channel, customer_id, status,
                shipping_name, shipping_phone, shipping_address, shipping_city,
                total_amount, vietship_order_id, tracking_code, note, updated_at;
    `, [
      shipping_name || null,
      shipping_phone || null,
      shipping_address || null,
      shipping_city || null,
      note || null,
      orderId
    ]);

    if (updateRes.rows.length === 0) {
      const existingRes = await client.query(
        'SELECT id, order_code, status, vietship_order_id, tracking_code FROM orders WHERE id = $1 LIMIT 1;',
        [orderId]
      );
      await client.query('ROLLBACK');
      if (existingRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Đơn hàng không tồn tại.' });
      }
      return res.status(409).json({
        success: false,
        already_processed: true,
        error: `Đơn hàng ${existingRes.rows[0].order_code} đang ở trạng thái '${existingRes.rows[0].status}', không thể chốt lại.`,
        data: existingRes.rows[0]
      });
    }

    confirmedOrder = updateRes.rows[0];

    // Bug 2 Fix: Chặn chốt & đẩy VietShip nếu thiếu SĐT hoặc Địa chỉ/Tỉnh thành vẫn còn rỗng / 'Chưa rõ'
    const finalPhone = String(confirmedOrder.shipping_phone || '').trim();
    const finalAddr = String(confirmedOrder.shipping_address || '').trim();
    const finalCity = String(confirmedOrder.shipping_city || '').trim();
    if (!finalPhone || finalPhone.length < 9) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        error: 'Vui lòng nhập Số điện thoại người nhận hợp lệ trước khi chốt đơn đẩy VietShip.'
      });
    }
    if (!finalAddr || finalAddr.toLowerCase().includes('chưa rõ')) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        error: 'Vui lòng bổ sung Địa chỉ giao hàng chi tiết (không để "Chưa rõ") trước khi chốt đơn.'
      });
    }
    if (!finalCity || finalCity.toLowerCase().includes('chưa rõ')) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        error: 'Vui lòng chọn Tỉnh / Thành phố giao hàng trước khi chốt đơn.'
      });
    }

    // Bug 4 Fix: Đồng bộ địa chỉ giao hàng chuẩn hóa mà nhân viên vừa chốt ngược về hồ sơ customers
    if (confirmedOrder.customer_id) {
      await client.query(`
        UPDATE customers
        SET shipping_address = $1,
            shipping_city = $2,
            updated_at = NOW()
        WHERE id = $3;
      `, [finalAddr, finalCity, confirmedOrder.customer_id]);
    }

    // Cập nhật lại các dòng sản phẩm trong cùng Transaction (nếu nhân viên chỉnh sửa)
    if (items && Array.isArray(items) && items.length > 0) {
      await client.query('DELETE FROM order_items WHERE order_id = $1', [orderId]);
      for (const it of items) {
        const qty = Math.max(1, Number(it.quantity || 1));
        const price = Math.max(0, Number(it.unit_price ?? it.price ?? 250000));
        await client.query(`
          INSERT INTO order_items (order_id, sku, product_name, quantity, price)
          VALUES ($1, $2, $3, $4, $5);
        `, [
          orderId,
          it.sku || 'AW-HOOD-WWLH-L',
          it.name || it.product_name || 'Walkerworld Logo Hoodie - Size L',
          qty,
          price
        ]);
      }

      // Luôn tính lại tổng tiền khớp 100% từ order_items trong cùng transaction
      const sumRes = await client.query(
        'SELECT COALESCE(SUM(quantity * price), 0) AS real_total FROM order_items WHERE order_id = $1;',
        [orderId]
      );
      const realTotal = Number(sumRes.rows[0]?.real_total || confirmedOrder.total_amount);
      await client.query('UPDATE orders SET total_amount = $1 WHERE id = $2;', [realTotal, orderId]);
      confirmedOrder.total_amount = realTotal;
    }

    await client.query('COMMIT');
    console.log(`[✅ CONFIRM ORDER] Mã đơn ${confirmedOrder.order_code} đã chốt an toàn sang 'processing'!`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[orderController] confirmOrder lỗi (đã ROLLBACK):', err.message);
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }

  // Sau khi COMMIT an toàn -> Đẩy sang VietShip & Tự động nhắn mã vận đơn về FB/Zalo khách
  const syncMeta = await syncOrderWithVietshipAndNotify(confirmedOrder);

  return res.json({
    success: true,
    ...syncMeta,
    data: confirmedOrder
  });
};

/**
 * POST /api/orders/:orderId/push-vietship  (Task B.1 — Nút đẩy lại VietShip khi server kho vừa bật lại)
 */
const retryPushVietship = async (req, res) => {
  const { orderId } = req.params;
  try {
    const { rows } = await pool.query(`
      SELECT id, order_code, source_channel, customer_id, status,
             shipping_name, shipping_phone, shipping_address, shipping_city,
             total_amount, vietship_order_id, tracking_code, note
      FROM orders
      WHERE id = $1 AND status IN ('processing', 'pushed_to_vietship')
      LIMIT 1;
    `, [orderId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy đơn hàng đã chốt để đẩy sang VietShip.' });
    }

    const orderRecord = rows[0];
    const syncMeta = await syncOrderWithVietshipAndNotify(orderRecord);
    return res.json({
      success: syncMeta.vietship_synced,
      ...syncMeta,
      data: orderRecord
    });
  } catch (err) {
    console.error('[orderController] retryPushVietship lỗi:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * POST /api/orders/:orderId/cancel  (Task B.1 — Hủy đơn nháp khi khách đổi ý)
 */
const cancelOrder = async (req, res) => {
  const { orderId } = req.params;
  const reason = (req.body && req.body.reason ? String(req.body.reason).trim() : '') || 'Nhân viên hủy đơn nháp theo yêu cầu khách';

  try {
    const { rows } = await pool.query(`
      UPDATE orders
      SET status = 'cancelled',
          note = CASE WHEN note IS NULL OR note = '' THEN $2 ELSE note || ' | ' || $2 END,
          updated_at = NOW()
      WHERE id = $1 AND status = 'draft'
      RETURNING id, order_code, status, note, updated_at;
    `, [orderId, `Đã hủy: ${reason}`]);

    if (rows.length === 0) {
      return res.status(409).json({
        success: false,
        error: 'Đơn hàng không tồn tại hoặc không còn ở trạng thái Đơn nháp (draft) để hủy.'
      });
    }

    console.log(`[❌ CANCEL ORDER] Đã hủy đơn nháp ${rows[0].order_code}!`);
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('[orderController] cancelOrder lỗi:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /api/orders?channel=&status=&q=  (Task C.1 — Danh sách Tổng hợp Đơn hàng Đa kênh)
 * Gom toàn bộ đơn từ Landing Page, Facebook, Zalo, Shopee, TikTok kèm chi tiết sản phẩm & mã vận đơn VietShip.
 */
const getAllOrders = async (req, res) => {
  const channel = req.query.channel ? String(req.query.channel).trim().toLowerCase() : '';
  const status = req.query.status ? String(req.query.status).trim().toLowerCase() : '';
  const q = req.query.q ? String(req.query.q).trim() : '';

  const conditions = [];
  const params = [];

  if (channel && channel !== 'all') {
    params.push(channel);
    conditions.push(`o.source_channel = $${params.length}`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conditions.push(`o.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    conditions.push(`(
      o.order_code ILIKE ${p}
      OR o.shipping_name ILIKE ${p}
      OR o.shipping_phone ILIKE ${p}
      OR COALESCE(o.tracking_code, '') ILIKE ${p}
      OR COALESCE(o.vietship_order_id, '') ILIKE ${p}
      OR EXISTS (
        SELECT 1 FROM order_items oi2
        WHERE oi2.order_id = o.id AND (oi2.sku ILIKE ${p} OR oi2.product_name ILIKE ${p})
      )
    )`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const { rows } = await pool.query(`
      SELECT
        o.id,
        o.order_code,
        o.source_channel,
        o.source_order_id,
        o.customer_id,
        o.status,
        o.shipping_name,
        o.shipping_phone,
        o.shipping_address,
        o.shipping_city,
        o.total_amount,
        o.vietship_order_id,
        o.tracking_code,
        o.note,
        o.created_at,
        o.updated_at,
        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'sku', oi.sku,
              'name', oi.product_name,
              'quantity', oi.quantity,
              'unit_price', oi.price
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'::json
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      ${whereClause}
      GROUP BY o.id
      ORDER BY COALESCE(o.updated_at, o.created_at) DESC
      LIMIT 200;
    `, params);

    return res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('[orderController] getAllOrders lỗi:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
};

const GOLD_VIEWS_SQL = `
  CREATE OR REPLACE VIEW v_orders_by_channel AS
  SELECT
    source_channel,
    COUNT(*)::INT AS total_orders,
    COUNT(*) FILTER (WHERE status = 'draft')::INT AS draft_orders,
    COUNT(*) FILTER (WHERE status = 'processing')::INT AS processing_orders,
    COUNT(*) FILTER (WHERE status = 'pushed_to_vietship')::INT AS pushed_orders,
    COUNT(*) FILTER (WHERE status = 'cancelled')::INT AS cancelled_orders,
    COALESCE(SUM(total_amount) FILTER (WHERE status != 'cancelled'), 0)::NUMERIC(14, 2) AS gross_revenue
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
   AND o.status != 'cancelled'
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

/**
 * GET /api/orders/gold-summary  (Task C.2 — Thống kê Tầng Gold từ 3 SQL Views)
 */
const getGoldSummary = async (req, res) => {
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
      // Nếu DB chưa khởi tạo lại qua FastAPI -> tự tạo 3 Gold Views ngay lập tức
      if (viewErr.code === '42P01') {
        await pool.query(GOLD_VIEWS_SQL);
        gold = await queryGoldViews();
      } else {
        throw viewErr;
      }
    }

    const totals = gold.by_channel.reduce(
      (acc, r) => {
        acc.total_orders += Number(r.total_orders || 0);
        acc.draft_orders += Number(r.draft_orders || 0);
        acc.processing_orders += Number(r.processing_orders || 0);
        acc.pushed_orders += Number(r.pushed_orders || 0);
        acc.cancelled_orders += Number(r.cancelled_orders || 0);
        acc.gross_revenue += Number(r.gross_revenue || 0);
        return acc;
      },
      { total_orders: 0, draft_orders: 0, processing_orders: 0, pushed_orders: 0, cancelled_orders: 0, gross_revenue: 0 }
    );

    const chatStats = gold.chat_conversion.reduce(
      (acc, r) => {
        acc.total_conversations += Number(r.total_conversations || 0);
        acc.converted_conversations += Number(r.converted_conversations || 0);
        return acc;
      },
      { total_conversations: 0, converted_conversations: 0 }
    );
    const overallConversionPct = chatStats.total_conversations > 0
      ? Number(((chatStats.converted_conversations * 100) / chatStats.total_conversations).toFixed(1))
      : 0;

    const pushAudit = gold.sync_audit.find((s) => s.action === 'push_to_vietship') || {
      total_attempts: 0,
      success_count: 0,
      failed_count: 0,
      success_rate_pct: 0
    };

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
    console.error('[orderController] getGoldSummary lỗi:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  getCatalog,
  getAllOrders,
  getGoldSummary,
  getDraftOrder,
  confirmOrder,
  cancelOrder,
  retryPushVietship
};

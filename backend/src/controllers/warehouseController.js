const pool = require('../config/db');
const { STOCK_EXCLUDED_STATUSES_SQL } = require('../constants/orderStatus');
const { DEFAULT_WAREHOUSE_CODE, DEFAULT_WAREHOUSE_INFO } = require('../services/catalogService');

const ALLOWED_FULFILLMENT_STATUSES = ['pending_pick', 'picking', 'packed_ready', 'handed_over'];

// GET /api/warehouse/inventory?q=&category=&lowStockOnly=
const listInventory = async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || 'all').trim().toLowerCase();
  const lowStockOnly = String(req.query.lowStockOnly || '').toLowerCase() === 'true';

  try {
    const [invRes, usageRes] = await Promise.all([
      pool.query(`
        SELECT sku, base_code, product_name, category, size,
               unit_price, base_stock, low_stock_threshold, image_url, updated_at
        FROM inventory_items
        ORDER BY category ASC, sku ASC;
      `),
      pool.query(`
        SELECT
          oi.sku,
          COALESCE(SUM(CASE WHEN o.status NOT IN (${STOCK_EXCLUDED_STATUSES_SQL}) THEN oi.quantity ELSE 0 END), 0)::int AS sold_qty,
          COALESCE(SUM(CASE WHEN o.status = 'draft' THEN oi.quantity ELSE 0 END), 0)::int AS reserved_qty
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.status NOT IN ('cancelled', 'returned')
        GROUP BY oi.sku;
      `)
    ]);

    const usageMap = {};
    for (const r of usageRes.rows || []) {
      usageMap[String(r.sku).toUpperCase()] = {
        sold_qty: Number(r.sold_qty || 0),
        reserved_qty: Number(r.reserved_qty || 0)
      };
    }

    const allItems = (invRes.rows || []).map((row) => {
      const sku = String(row.sku).toUpperCase();
      const baseStock = Number(row.base_stock ?? 0);
      const lowThresh = Number(row.low_stock_threshold ?? 5);
      const usage = usageMap[sku] || { sold_qty: 0, reserved_qty: 0 };
      const availableStock = Math.max(0, baseStock - usage.sold_qty);
      return {
        sku,
        base_code: row.base_code,
        product_name: row.product_name,
        category: row.category,
        size: row.size,
        unit_price: Number(row.unit_price || 0),
        base_stock: baseStock,
        sold_qty: usage.sold_qty,
        reserved_qty: usage.reserved_qty,
        available_stock: availableStock,
        low_stock_threshold: lowThresh,
        is_low_stock: availableStock > 0 && availableStock <= lowThresh,
        is_out_of_stock: availableStock <= 0,
        image_url: row.image_url || '',
        updated_at: row.updated_at
      };
    });

    const summary = allItems.reduce(
      (acc, it) => ({
        total_skus: acc.total_skus + 1,
        total_base_stock: acc.total_base_stock + it.base_stock,
        total_available: acc.total_available + it.available_stock,
        total_sold: acc.total_sold + it.sold_qty,
        low_stock_count: acc.low_stock_count + (it.is_low_stock ? 1 : 0),
        out_of_stock_count: acc.out_of_stock_count + (it.is_out_of_stock ? 1 : 0)
      }),
      { total_skus: 0, total_base_stock: 0, total_available: 0, total_sold: 0, low_stock_count: 0, out_of_stock_count: 0 }
    );

    const filtered = allItems.filter((it) => {
      if (category && category !== 'all' && it.category.toLowerCase() !== category) return false;
      if (lowStockOnly && !it.is_low_stock && !it.is_out_of_stock) return false;
      if (q) {
        const hay = `${it.sku} ${it.product_name} ${it.category} ${it.size}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return res.json({
      success: true,
      warehouse: DEFAULT_WAREHOUSE_INFO,
      summary,
      count: filtered.length,
      data: filtered
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// POST /api/warehouse/import - Nhập kho hoặc điều chỉnh tồn gốc (duy nhất luồng cộng/trừ base_stock + ghi sổ cái)
const importOrAdjustStock = async (req, res) => {
  const rawSku = String(req.body?.sku || '').trim().toUpperCase();
  const movementType = String(req.body?.movement_type || 'import').trim().toLowerCase();
  const delta = parseInt(req.body?.quantity_delta, 10);
  const unitPriceRaw = req.body?.unit_price;
  const lowThreshRaw = req.body?.low_stock_threshold;
  const note = String(req.body?.note || '').trim() || (movementType === 'import' ? 'Nhập bổ sung tồn kho' : 'Điều chỉnh kiểm kê tồn kho');

  if (!rawSku) {
    return res.status(400).json({ success: false, error: 'Vui lòng chọn mã SKU.' });
  }
  if (!['import', 'adjust'].includes(movementType)) {
    return res.status(400).json({ success: false, error: 'movement_type chỉ chấp nhận import hoặc adjust.' });
  }
  if (!Number.isInteger(delta) || delta === 0) {
    return res.status(400).json({ success: false, error: 'Số lượng nhập/điều chỉnh phải là số nguyên khác 0.' });
  }
  if (movementType === 'import' && delta < 0) {
    return res.status(400).json({ success: false, error: 'Phiếu nhập kho (import) yêu cầu số lượng lớn hơn 0.' });
  }

  let nextPrice = null;
  if (unitPriceRaw !== undefined && unitPriceRaw !== null && unitPriceRaw !== '') {
    nextPrice = Number(unitPriceRaw);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      return res.status(400).json({ success: false, error: 'Đơn giá bán phải lớn hơn 0.' });
    }
  }
  let nextLowThresh = null;
  if (lowThreshRaw !== undefined && lowThreshRaw !== null && lowThreshRaw !== '') {
    nextLowThresh = parseInt(lowThreshRaw, 10);
    if (!Number.isInteger(nextLowThresh) || nextLowThresh < 0) {
      return res.status(400).json({ success: false, error: 'Ngưỡng cảnh báo sắp hết không hợp lệ.' });
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1));', [rawSku]);

    const curRes = await client.query(
      'SELECT sku, product_name, base_stock, unit_price, low_stock_threshold FROM inventory_items WHERE sku = $1 FOR UPDATE;',
      [rawSku]
    );
    if (curRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: `Không tìm thấy SKU '${rawSku}' trong bảng tồn kho.` });
    }

    const curr = curRes.rows[0];
    const soldRes = await client.query(
      `
      SELECT COALESCE(SUM(oi.quantity), 0)::int AS sold_qty
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE oi.sku = $1 AND o.status NOT IN (${STOCK_EXCLUDED_STATUSES_SQL});
      `,
      [rawSku]
    );
    const soldQty = Number(soldRes.rows[0]?.sold_qty || 0);
    const newBaseStock = Number(curr.base_stock) + delta;
    if (newBaseStock < soldQty) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: `Không thể giảm tồn gốc xuống ${newBaseStock} vì hiện đã có ${soldQty} sản phẩm đang giữ/xuất bán.`
      });
    }

    const updRes = await client.query(
      `
      UPDATE inventory_items
      SET base_stock = $1,
          unit_price = COALESCE($2, unit_price),
          low_stock_threshold = COALESCE($3, low_stock_threshold),
          updated_at = NOW()
      WHERE sku = $4
      RETURNING sku, product_name, base_stock, unit_price, low_stock_threshold, updated_at;
      `,
      [newBaseStock, nextPrice, nextLowThresh, rawSku]
    );

    const newAvailable = Math.max(0, newBaseStock - soldQty);
    const movRes = await client.query(
      `
      INSERT INTO stock_movements (sku, movement_type, quantity_delta, balance_after, note, actor)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, sku, movement_type, quantity_delta, balance_after, note, actor, created_at;
      `,
      [rawSku, movementType, delta, newAvailable, note, req.user?.username || 'warehouse']
    );

    await client.query('COMMIT');
    return res.json({
      success: true,
      item: { ...updRes.rows[0], sold_qty: soldQty, available_stock: newAvailable },
      movement: movRes.rows[0]
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
};

// GET /api/warehouse/movements?sku=&type=&limit=50
const listStockMovements = async (req, res) => {
  const sku = String(req.query.sku || '').trim().toUpperCase();
  const type = String(req.query.type || 'all').trim().toLowerCase();
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit || '60', 10) || 60));

  const conditions = [];
  const params = [];
  if (sku) {
    params.push(`%${sku}%`);
    conditions.push(`UPPER(sm.sku) LIKE $${params.length}`);
  }
  if (type && type !== 'all') {
    params.push(type);
    conditions.push(`sm.movement_type = $${params.length}`);
  }
  params.push(limit);
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const { rows } = await pool.query(
      `
      SELECT sm.id, sm.sku, COALESCE(i.product_name, sm.sku) AS product_name,
             sm.movement_type, sm.quantity_delta, sm.balance_after,
             sm.reference_order_code, sm.note, sm.actor, sm.created_at
      FROM stock_movements sm
      LEFT JOIN inventory_items i ON i.sku = sm.sku
      ${whereClause}
      ORDER BY sm.created_at DESC, sm.id DESC
      LIMIT $${params.length};
      `,
      params
    );
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// GET /api/warehouse/fulfillments?status=&channel=&q=
const listFulfillments = async (req, res) => {
  const statusFilter = String(req.query.status || 'all').trim().toLowerCase();
  const channelFilter = String(req.query.channel || 'all').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();

  try {
    // Tự đồng bộ phiếu kho cho các đơn đủ điều kiện chưa có bản ghi (an toàn & idempotent)
    await pool.query(`
      INSERT INTO warehouse_fulfillments (order_id, status, warehouse_code, packed_at, handed_over_at)
      SELECT
        o.id,
        CASE
          WHEN o.status IN ('pushed_to_vietship', 'packed', 'shipping', 'delivered', 'returned') THEN 'handed_over'
          ELSE 'pending_pick'
        END,
        $1,
        CASE WHEN o.status IN ('pushed_to_vietship', 'packed', 'shipping', 'delivered', 'returned') THEN o.updated_at ELSE NULL END,
        CASE WHEN o.status IN ('pushed_to_vietship', 'packed', 'shipping', 'delivered', 'returned') THEN o.updated_at ELSE NULL END
      FROM orders o
      WHERE o.status NOT IN ('draft', 'cancelled')
      ON CONFLICT (order_id) DO NOTHING;
    `, [DEFAULT_WAREHOUSE_CODE]);

    // Đồng bộ trạng thái đã bàn giao cho các phiếu đã được đẩy sang VietShip (Cut-off / Hỏa tốc)
    await pool.query(`
      UPDATE warehouse_fulfillments wf
      SET status = 'handed_over',
          packed_at = COALESCE(wf.packed_at, o.updated_at, NOW()),
          handed_over_at = COALESCE(wf.handed_over_at, o.updated_at, NOW()),
          updated_at = NOW()
      FROM orders o
      WHERE wf.order_id = o.id
        AND o.status IN ('pushed_to_vietship', 'packed', 'shipping', 'delivered', 'returned')
        AND wf.status != 'handed_over';
    `);

    const { rows } = await pool.query(`
      SELECT
        wf.id AS fulfillment_id,
        wf.order_id,
        wf.status AS warehouse_status,
        wf.warehouse_code,
        wf.packer_name,
        wf.package_weight_gram,
        wf.note AS warehouse_note,
        wf.packed_at,
        wf.handed_over_at,
        wf.updated_at AS warehouse_updated_at,
        o.order_code,
        o.source_channel,
        o.status AS order_status,
        o.shipping_name,
        o.shipping_phone,
        o.shipping_address,
        o.shipping_city,
        o.subtotal_amount,
        o.discount_amount,
        o.promotion_code,
        o.total_amount,
        o.vietship_order_id,
        o.tracking_code,
        o.note AS order_note,
        o.created_at,
        COALESCE(
          json_agg(json_build_object('id', oi.id, 'sku', oi.sku, 'name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.price))
          FILTER (WHERE oi.id IS NOT NULL), '[]'::json
        ) AS items
      FROM warehouse_fulfillments wf
      JOIN orders o ON o.id = wf.order_id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.status NOT IN ('draft', 'cancelled')
      GROUP BY wf.id, o.id
      ORDER BY
        CASE wf.status
          WHEN 'pending_pick' THEN 0
          WHEN 'picking' THEN 1
          WHEN 'packed_ready' THEN 2
          ELSE 3
        END,
        o.created_at DESC
      LIMIT 150;
    `);

    const counts = { pending_pick: 0, picking: 0, packed_ready: 0, handed_over: 0, total: rows.length };
    for (const r of rows) {
      if (counts[r.warehouse_status] !== undefined) counts[r.warehouse_status] += 1;
    }

    const filtered = rows.filter((r) => {
      if (statusFilter && statusFilter !== 'all' && r.warehouse_status !== statusFilter) return false;
      if (channelFilter && channelFilter !== 'all' && r.source_channel !== channelFilter) return false;
      if (q) {
        const hay = `${r.order_code} ${r.shipping_name} ${r.shipping_phone} ${r.tracking_code || ''} ${r.source_channel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return res.json({
      success: true,
      warehouse: DEFAULT_WAREHOUSE_INFO,
      counts,
      count: filtered.length,
      data: filtered
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// POST /api/warehouse/fulfillments/:orderId/status - Chuyển trạng thái phiếu đóng gói kho (không chạm orders.status)
const updateFulfillmentStatus = async (req, res) => {
  const orderId = Number(req.params.orderId);
  const nextStatus = String(req.body?.status || '').trim().toLowerCase();
  const weightRaw = req.body?.package_weight_gram;
  const packerName = req.body?.packer_name ? String(req.body.packer_name).trim().slice(0, 100) : (req.user?.display_name || req.user?.username || 'Quản lý kho');
  const note = req.body?.note !== undefined ? String(req.body.note || '').trim().slice(0, 500) : null;

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ success: false, error: 'orderId không hợp lệ.' });
  }
  if (!ALLOWED_FULFILLMENT_STATUSES.includes(nextStatus)) {
    return res.status(400).json({
      success: false,
      error: `Trạng thái kho không hợp lệ (${ALLOWED_FULFILLMENT_STATUSES.join(' | ')}).`
    });
  }

  let weightGram = null;
  if (weightRaw !== undefined && weightRaw !== null && weightRaw !== '') {
    weightGram = parseInt(weightRaw, 10);
    if (!Number.isInteger(weightGram) || weightGram <= 0 || weightGram > 50000) {
      return res.status(400).json({ success: false, error: 'Cân nặng gói hàng phải từ 1 đến 50.000 gram.' });
    }
  }

  try {
    const ordRes = await pool.query('SELECT id, order_code, status FROM orders WHERE id = $1 LIMIT 1;', [orderId]);
    if (ordRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Đơn hàng không tồn tại.' });
    }
    if (['draft', 'cancelled'].includes(ordRes.rows[0].status)) {
      return res.status(409).json({ success: false, error: 'Không thể tạo/đóng gói phiếu kho cho đơn nháp hoặc đơn đã hủy.' });
    }

    const curFulRes = await pool.query(
      'SELECT status FROM warehouse_fulfillments WHERE order_id = $1 LIMIT 1;',
      [orderId]
    );
    const currentFulStatus = curFulRes.rows?.[0]?.status || 'pending_pick';
    if (currentFulStatus === 'handed_over') {
      return res.status(409).json({
        success: false,
        error: 'Kiện hàng đã bàn giao ĐVVC, không thể chỉnh sửa cân nặng hay trạng thái phiếu kho.'
      });
    }
    const isEditingWeightOrNote = (weightRaw !== undefined && weightRaw !== null && weightRaw !== '') || (note !== null && note !== '');
    if (nextStatus === 'pending_pick' && isEditingWeightOrNote) {
      return res.status(409).json({
        success: false,
        error: 'Vui lòng bấm "Bắt đầu soạn" trước khi nhập cân nặng hoặc ghi chú đóng gói.'
      });
    }

    const { rows } = await pool.query(
      `
      INSERT INTO warehouse_fulfillments (
        order_id, status, warehouse_code, packer_name, package_weight_gram, note, packed_at, handed_over_at, updated_at
      ) VALUES (
        $1::int, $2::varchar, $3::varchar, $4::varchar, COALESCE($5::int, 500), $6::text,
        CASE WHEN $2::varchar IN ('packed_ready', 'handed_over') THEN NOW() ELSE NULL END,
        CASE WHEN $2::varchar = 'handed_over' THEN NOW() ELSE NULL END,
        NOW()
      )
      ON CONFLICT (order_id) DO UPDATE SET
        status = EXCLUDED.status,
        packer_name = COALESCE(EXCLUDED.packer_name, warehouse_fulfillments.packer_name),
        package_weight_gram = COALESCE($5::int, warehouse_fulfillments.package_weight_gram),
        note = COALESCE($6::text, warehouse_fulfillments.note),
        packed_at = CASE
          WHEN EXCLUDED.status IN ('packed_ready', 'handed_over') THEN COALESCE(warehouse_fulfillments.packed_at, NOW())
          ELSE warehouse_fulfillments.packed_at
        END,
        handed_over_at = CASE
          WHEN EXCLUDED.status = 'handed_over' THEN COALESCE(warehouse_fulfillments.handed_over_at, NOW())
          ELSE warehouse_fulfillments.handed_over_at
        END,
        updated_at = NOW()
      RETURNING *;
      `,
      [orderId, nextStatus, DEFAULT_WAREHOUSE_CODE, packerName, weightGram, note]
    );

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  listInventory,
  importOrAdjustStock,
  listStockMovements,
  listFulfillments,
  updateFulfillmentStatus
};

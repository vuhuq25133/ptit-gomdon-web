const pool = require('../../config/db');
const { CANCELLABLE_STATUSES_SQL } = require('../../constants/orderStatus');
const { resolveCanonicalItems, checkAndLockStockInTx } = require('../../services/catalogService');
const { resolveDraftConflict, clearDraftContextForOrder } = require('../../services/draftContextService');
const { normalizeVnPhone, syncCustomerPhoneInTx } = require('../../services/customerPhoneSync');
const { queryLatestSilverOrder } = require('./orderQueryController');

// Thay thế danh sách order_items và tính lại total_amount trong 1 Transaction
const replaceOrderItemsInTx = async (client, orderId, canonicalItems, fallbackTotal) => {
  await client.query('DELETE FROM order_items WHERE order_id = $1', [orderId]);
  for (const it of canonicalItems) {
    await client.query(
      'INSERT INTO order_items (order_id, sku, product_name, quantity, price) VALUES ($1, $2, $3, $4, $5);',
      [orderId, it.sku, it.name, it.quantity, it.price]
    );
  }
  const sumRes = await client.query(
    'SELECT COALESCE(SUM(quantity * price), 0) AS real_total FROM order_items WHERE order_id = $1;',
    [orderId]
  );
  const realTotal = Number(sumRes.rows[0]?.real_total || fallbackTotal);
  await client.query('UPDATE orders SET total_amount = $1 WHERE id = $2;', [realTotal, orderId]);
  return realTotal;
};

// POST /api/orders/:orderId/apply-conflict — Áp dụng hoặc bỏ qua conflict SĐT/địa chỉ 1-click
const applyDraftConflict = async (req, res) => {
  const { orderId } = req.params;
  const { field, value, city, channel, sender_id: senderId, dismiss_only: dismissOnly } = req.body || {};

  if (!['phone', 'address'].includes(field)) {
    return res.status(400).json({ success: false, error: 'Trường xung đột không hợp lệ (phone | address).' });
  }
  if (dismissOnly) {
    const ctx = await resolveDraftConflict(channel, senderId, field, false);
    return res.json({ success: true, dismissed: true, draft_context: ctx });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ordRes = await client.query(
      "SELECT id, order_code, source_channel, customer_id, shipping_name, shipping_phone, shipping_address, shipping_city FROM orders WHERE id = $1 AND status = 'draft' LIMIT 1;",
      [orderId]
    );
    if (ordRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: 'Đơn hàng không còn ở trạng thái nháp.' });
    }
    const ord = ordRes.rows[0];
    let finalCustomerId = ord.customer_id;
    let mergeInfo = { merged: false, removedOldCustomer: false };

    if (field === 'phone') {
      const cleanPhone = normalizeVnPhone(value);
      if (!cleanPhone || cleanPhone.length < 9) {
        await client.query('ROLLBACK');
        return res.status(400).json({ success: false, error: 'SĐT mới không hợp lệ.' });
      }
      mergeInfo = await syncCustomerPhoneInTx(client, {
        orderId: ord.id, oldCustomerId: ord.customer_id, newPhone: cleanPhone,
        shippingName: ord.shipping_name, shippingAddress: ord.shipping_address,
        shippingCity: ord.shipping_city, sourceChannel: ord.source_channel, phoneEdited: true
      });
      finalCustomerId = mergeInfo.customerId || ord.customer_id;
    } else {
      const newAddr = String(value || '').trim();
      const newCity = city ? String(city).trim() : ord.shipping_city;
      await client.query('UPDATE orders SET shipping_address = $1, shipping_city = $2, updated_at = NOW() WHERE id = $3;', [newAddr, newCity, ord.id]);
      if (ord.customer_id) {
        await client.query('UPDATE customers SET shipping_address = $1, shipping_city = $2, updated_at = NOW() WHERE id = $3;', [newAddr, newCity, ord.customer_id]);
      }
    }

    await client.query('COMMIT');
    const updatedCtx = await resolveDraftConflict(channel || ord.source_channel, senderId, field, true);
    const updatedOrder = await queryLatestSilverOrder(finalCustomerId, ord.source_channel);
    return res.json({
      success: true, customer_id: finalCustomerId, merged: mergeInfo.merged,
      removed_old_customer: mergeInfo.removedOldCustomer, data: updatedOrder, draft_context: updatedCtx
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
};

// PUT /api/orders/:orderId/draft — Lưu thay đổi đơn nháp (chưa chốt)
const saveDraftOrder = async (req, res) => {
  const { orderId } = req.params;
  const { shipping_name, shipping_phone, shipping_address, shipping_city, note, items } = req.body || {};

  const normalizedPhone = shipping_phone ? normalizeVnPhone(shipping_phone) : null;
  if (shipping_phone && (!normalizedPhone || normalizedPhone.length < 9)) {
    return res.status(400).json({ success: false, error: 'Số điện thoại nhận hàng không hợp lệ.' });
  }

  const client = await pool.connect();
  let savedOrder = null;
  let mergeInfo = { merged: false, removedOldCustomer: false };

  try {
    await client.query('BEGIN');
    const prevRes = await client.query("SELECT id, customer_id, shipping_phone FROM orders WHERE id = $1 AND status = 'draft' LIMIT 1;", [orderId]);
    if (prevRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: 'Đơn hàng không còn ở trạng thái nháp để lưu.' });
    }
    const phoneChanged = Boolean(normalizedPhone && normalizedPhone !== String(prevRes.rows[0].shipping_phone || '').trim());

    const updateRes = await client.query(`
      UPDATE orders
      SET shipping_name = COALESCE($1, shipping_name), shipping_phone = COALESCE($2, shipping_phone),
          shipping_address = COALESCE($3, shipping_address), shipping_city = COALESCE($4, shipping_city),
          note = COALESCE($5, note), updated_at = NOW()
      WHERE id = $6 AND status = 'draft'
      RETURNING id, order_code, source_channel, customer_id, status,
                shipping_name, shipping_phone, shipping_address, shipping_city,
                total_amount, vietship_order_id, tracking_code, note, updated_at;
    `, [shipping_name || null, normalizedPhone || null, shipping_address || null, shipping_city || null, note !== undefined ? note : null, orderId]);

    savedOrder = updateRes.rows[0];
    if (savedOrder.customer_id) {
      mergeInfo = await syncCustomerPhoneInTx(client, {
        orderId: savedOrder.id, oldCustomerId: savedOrder.customer_id, newPhone: savedOrder.shipping_phone,
        shippingName: savedOrder.shipping_name, shippingAddress: savedOrder.shipping_address,
        shippingCity: savedOrder.shipping_city, sourceChannel: savedOrder.source_channel, phoneEdited: phoneChanged
      });
      if (mergeInfo.customerId) savedOrder.customer_id = mergeInfo.customerId;
    }

    if (items && Array.isArray(items) && items.length > 0) {
      const canonicalItems = await resolveCanonicalItems(items);
      savedOrder.total_amount = await replaceOrderItemsInTx(client, orderId, canonicalItems, savedOrder.total_amount);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }

  await clearDraftContextForOrder(pool, savedOrder.source_channel, savedOrder.customer_id, req.body?.sender_id || null);
  const updatedOrder = await queryLatestSilverOrder(savedOrder.customer_id, savedOrder.source_channel);
  return res.json({ success: true, customer_id: savedOrder.customer_id, merged: mergeInfo.merged, data: updatedOrder || savedOrder });
};

// POST /api/orders/:orderId/confirm — Chốt đơn MXH sang 'processing' (giữ tồn kho, chờ gom đợt)
const confirmOrder = async (req, res) => {
  const { orderId } = req.params;
  const { shipping_name, shipping_phone, shipping_address, shipping_city, note, items } = req.body || {};

  const client = await pool.connect();
  let confirmedOrder = null;

  try {
    await client.query('BEGIN');
    const updateRes = await client.query(`
      UPDATE orders
      SET shipping_name = COALESCE($1, shipping_name), shipping_phone = COALESCE($2, shipping_phone),
          shipping_address = COALESCE($3, shipping_address), shipping_city = COALESCE($4, shipping_city),
          note = COALESCE($5, note), status = 'processing', updated_at = NOW()
      WHERE id = $6 AND status = 'draft'
      RETURNING id, order_code, source_channel, customer_id, status,
                shipping_name, shipping_phone, shipping_address, shipping_city,
                total_amount, vietship_order_id, tracking_code, note, updated_at;
    `, [shipping_name || null, shipping_phone || null, shipping_address || null, shipping_city || null, note || null, orderId]);

    if (updateRes.rows.length === 0) {
      const existingRes = await client.query('SELECT id, order_code, status, vietship_order_id, tracking_code FROM orders WHERE id = $1 LIMIT 1;', [orderId]);
      await client.query('ROLLBACK');
      if (existingRes.rows.length === 0) return res.status(404).json({ success: false, error: 'Đơn hàng không tồn tại.' });
      return res.status(409).json({
        success: false, already_processed: true,
        error: `Đơn hàng ${existingRes.rows[0].order_code} đang ở trạng thái '${existingRes.rows[0].status}', không thể chốt lại.`,
        data: existingRes.rows[0]
      });
    }

    confirmedOrder = updateRes.rows[0];
    const finalPhone = String(confirmedOrder.shipping_phone || '').trim();
    const finalAddr = String(confirmedOrder.shipping_address || '').trim();
    const finalCity = String(confirmedOrder.shipping_city || '').trim();
    if (!finalPhone || finalPhone.length < 9) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, error: 'Vui lòng nhập Số điện thoại người nhận hợp lệ trước khi chốt đơn.' });
    }
    if (!finalAddr || finalAddr.toLowerCase().includes('chưa rõ')) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, error: 'Vui lòng bổ sung Địa chỉ giao hàng chi tiết trước khi chốt đơn.' });
    }
    if (!finalCity || finalCity.toLowerCase().includes('chưa rõ')) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, error: 'Vui lòng chọn Tỉnh / Thành phố giao hàng trước khi chốt đơn.' });
    }

    if (confirmedOrder.customer_id) {
      const phoneSync = await syncCustomerPhoneInTx(client, {
        orderId: confirmedOrder.id, oldCustomerId: confirmedOrder.customer_id, newPhone: finalPhone,
        shippingName: confirmedOrder.shipping_name, shippingAddress: finalAddr,
        shippingCity: finalCity, sourceChannel: confirmedOrder.source_channel, phoneEdited: Boolean(shipping_phone)
      });
      if (phoneSync.customerId) confirmedOrder.customer_id = phoneSync.customerId;
    }

    // Chuẩn hóa giá Catalog (K5) & khóa SKU chống vượt tồn kho (K1, K2)
    let canonicalItems = null;
    let itemsToCheck = [];
    if (items && Array.isArray(items) && items.length > 0) {
      canonicalItems = await resolveCanonicalItems(items);
      itemsToCheck = canonicalItems;
    } else {
      itemsToCheck = (await client.query('SELECT sku, product_name AS name, quantity, price FROM order_items WHERE order_id = $1;', [orderId])).rows || [];
    }

    const stockCheck = await checkAndLockStockInTx(client, itemsToCheck, orderId);
    if (!stockCheck.ok) {
      await client.query('ROLLBACK');
      const detailText = stockCheck.shortages.map((s) => `${s.sku} (đặt ${s.requested}, còn ${s.available})`).join(', ');
      return res.status(409).json({
        success: false, code: 'INSUFFICIENT_STOCK', shortages: stockCheck.shortages,
        error: `Không đủ tồn kho để chốt đơn: ${detailText}.`
      });
    }

    if (canonicalItems && canonicalItems.length > 0) {
      confirmedOrder.total_amount = await replaceOrderItemsInTx(client, orderId, canonicalItems, confirmedOrder.total_amount);
    }

    await client.query('COMMIT');
    console.log(`[✅ CONFIRM ORDER] ${confirmedOrder.order_code} -> 'processing' (đã giữ tồn kho chờ gom đợt)`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[orderMutation] confirmOrder lỗi:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }

  await clearDraftContextForOrder(pool, confirmedOrder.source_channel, confirmedOrder.customer_id, req.body?.sender_id || null);
  return res.json({ success: true, queued_for_batch: true, vietship_synced: false, customer_notified: false, data: confirmedOrder });
};

// POST /api/orders/:orderId/cancel — Hủy đơn 'draft' hoặc 'processing' (tự nhả tồn kho)
const cancelOrder = async (req, res) => {
  const { orderId } = req.params;
  const reason = (req.body?.reason ? String(req.body.reason).trim() : '') || 'Nhân viên hủy đơn theo yêu cầu khách';
  try {
    const { rows } = await pool.query(`
      UPDATE orders
      SET status = 'cancelled',
          note = CASE WHEN note IS NULL OR note = '' THEN $2 ELSE note || ' | ' || $2 END,
          updated_at = NOW()
      WHERE id = $1 AND status IN (${CANCELLABLE_STATUSES_SQL})
      RETURNING id, order_code, source_channel, customer_id, status, note, updated_at;
    `, [orderId, `Đã hủy: ${reason}`]);

    if (rows.length === 0) {
      return res.status(409).json({
        success: false,
        error: 'Chỉ có thể hủy đơn khi đang ở trạng thái Đơn nháp hoặc Chờ gom đợt (trước khi bàn giao VietShip).'
      });
    }
    await clearDraftContextForOrder(pool, rows[0].source_channel, rows[0].customer_id, req.body?.sender_id || null);
    console.log(`[❌ CANCEL ORDER] Đã hủy đơn ${rows[0].order_code}`);
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = { applyDraftConflict, saveDraftOrder, confirmOrder, cancelOrder };

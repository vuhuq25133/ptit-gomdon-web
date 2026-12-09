/**
 * BỘ KIỂM THỬ PHẢN BIỆN (/GRILL-IDEA) — CHẶNG B (TASK B.1 + B.2) & CHẶNG C (TASK C.1 + C.2)
 * =========================================================================================
 * 10 kịch bản kiểm thử toàn diện:
 *   1. [B.1+B.2] Confirm -> Transaction BEGIN..COMMIT -> Sync customers -> VietShip (VNPOST) -> Tự nhắn Zalo & lưu Cột 2.
 *   2. [B.1 Bug 2] Chặn chốt đơn khi thiếu SĐT / Địa chỉ "Chưa rõ" / Tỉnh "Chưa rõ" (HTTP 400 + ROLLBACK).
 *   3. [B.1] Chống bấm đúp (WHERE status = 'draft') -> HTTP 409 ROLLBACK, không đẩy trùng & không nhắn lặp.
 *   4. [B.1] Lỗi giữa chừng khi cập nhật order_items -> ROLLBACK nguyên tử & release client.
 *   5. [B.1] VietShip (Port 8001) tắt -> Vẫn chốt an toàn sang PROCESSING (HTTP 200, vietship_synced=false).
 *   6. [B.2 Bug 3] Chống nhắn trùng mã vận đơn ở tầng DB (`external_message_id` ON CONFLICT DO NOTHING -> không gửi lần 2).
 *   7. [B.1] retryPushVietship -> Đẩy lại thành công đơn PROCESSING sang VietShip & tự nhắn báo khách.
 *   8. [B.1] cancelOrder -> Hủy đơn draft sang cancelled (200), chặn hủy đơn đã chốt (409).
 *   9. [C.1] getAllOrders -> Lọc đúng theo kênh, trạng thái & từ khóa tìm kiếm (mã đơn / SĐT / SKU / VNPOST).
 *  10. [C.2] getGoldSummary -> Tự động tạo 3 SQL Views tầng Gold khi DB chưa có (42P01) & tổng hợp chuẩn 4 thẻ KPI.
 */
const assert = require('assert');
const pool = require('../src/config/db');
const {
  confirmOrder,
  cancelOrder,
  retryPushVietship,
  getAllOrders,
  getGoldSummary
} = require('../src/controllers/orderController');
const { sendSystemNotificationToCustomer } = require('../src/controllers/messageController');

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; }
  };
}

(async () => {
  const origFetch = global.fetch;

  console.log('='.repeat(80));
  console.log('🔥 BỘ KIỂM THỬ PHẢN BIỆN (/GRILL-IDEA) — 10 KỊCH BẢN CHẶNG B & CHẶNG C');
  console.log('='.repeat(80));

  // 1. Confirm -> Transaction COMMIT -> Sync customers -> VietShip -> Auto Notify Zalo
  let sqlLog = [];
  let released = false;
  let customerSynced = false;
  pool.connect = async () => ({
    query: async (sql) => {
      sqlLog.push(sql.trim().split('\n')[0]);
      if (sql.includes('UPDATE orders') && sql.includes("status = 'draft'")) {
        return {
          rows: [{
            id: 10,
            order_code: 'ORD_ZL_10',
            source_channel: 'zalo',
            customer_id: 5,
            status: 'processing',
            shipping_name: 'Lê Thanh Tùng',
            shipping_phone: '0398510143',
            shipping_address: 'Yên Xá, Tân Triều',
            shipping_city: 'Hà Nội',
            total_amount: 264000
          }]
        };
      }
      if (sql.includes('UPDATE customers')) {
        customerSynced = true;
        return { rows: [] };
      }
      if (sql.includes('SUM(quantity * price)')) {
        return { rows: [{ real_total: 528000 }] };
      }
      return { rows: [] };
    },
    release: () => { released = true; }
  });

  let savedNotifyMsg = null;
  let savedDedupKey = null;
  pool.query = async (sql, params) => {
    if (sql.includes('FROM conversations')) {
      return { rows: [{ id: 99, channel: 'zalo', channel_conversation_id: 'ZALO_UID_99' }] };
    }
    if (sql.includes('INSERT INTO messages')) {
      savedNotifyMsg = params[1];
      savedDedupKey = params[2];
      return { rows: [{ id: 501, content: params[1] }] };
    }
    return { rows: [] };
  };

  let zaloSentPayload = null;
  global.fetch = async (url, opts) => {
    if (url.includes('/push-vietship')) {
      return {
        ok: true,
        json: async () => ({ success: true, vietship_order_id: 'VS_00010', tracking_code: 'VNPOST_VS_00010' })
      };
    }
    if (url.includes('/zalo/send')) {
      zaloSentPayload = JSON.parse(opts.body);
      return { ok: true, json: async () => ({ success: true }) };
    }
    throw new Error('Unexpected fetch URL: ' + url);
  };

  const res1 = makeRes();
  await confirmOrder({
    params: { orderId: '10' },
    body: {
      shipping_name: 'Lê Thanh Tùng',
      items: [{ sku: 'AW-HOOD-WCH-XL', name: 'Walker Core Hoodie - Size XL', quantity: 2, unit_price: 264000 }]
    }
  }, res1);

  assert.strictEqual(res1.statusCode, 200);
  assert.strictEqual(released, true);
  assert.strictEqual(customerSynced, true, 'Phải đồng bộ địa chỉ chuẩn về bảng customers!');
  assert(sqlLog.includes('BEGIN') && sqlLog.includes('COMMIT'));
  assert.strictEqual(res1.body.vietship_synced, true);
  assert.strictEqual(res1.body.customer_notified, true);
  assert.strictEqual(res1.body.data.status, 'pushed_to_vietship');
  assert.strictEqual(res1.body.data.tracking_code, 'VNPOST_VS_00010');
  assert.strictEqual(res1.body.data.total_amount, 528000);
  assert(savedNotifyMsg && savedNotifyMsg.includes('VNPOST_VS_00010'));
  assert.strictEqual(savedDedupKey, 'NOTIFY_TRACK_ORD_ZL_10');
  assert.strictEqual(zaloSentPayload.recipient_id, 'ZALO_UID_99');
  console.log('✅ [PASS 1/10] Confirm -> Transaction + Sync customers -> VietShip (VNPOST_VS_00010) -> Tự nhắn Zalo!');

  // 2. Bug 2 Fix: Block confirming order with "Chưa rõ" address / city or invalid phone -> HTTP 400 + ROLLBACK
  for (const [label, badRow] of [
    ['Thiếu SĐT', { shipping_phone: '', shipping_address: '45 Lê Duẩn', shipping_city: 'Đà Nẵng' }],
    ['Địa chỉ Chưa rõ', { shipping_phone: '0905111222', shipping_address: 'Chưa rõ địa chỉ (Cần nhân viên bổ sung)', shipping_city: 'Đà Nẵng' }],
    ['Tỉnh Chưa rõ', { shipping_phone: '0905111222', shipping_address: '45 Lê Duẩn', shipping_city: 'Chưa rõ' }]
  ]) {
    let rb = false;
    pool.connect = async () => ({
      query: async (sql) => {
        if (sql === 'ROLLBACK') rb = true;
        if (sql.includes('UPDATE orders')) {
          return { rows: [{ id: 15, order_code: 'ORD_BAD', source_channel: 'facebook', customer_id: 1, status: 'processing', ...badRow }] };
        }
        return { rows: [] };
      },
      release: () => {}
    });
    const rBad = makeRes();
    await confirmOrder({ params: { orderId: '15' }, body: {} }, rBad);
    assert.strictEqual(rBad.statusCode, 400, `Phải chặn 400 khi ${label}`);
    assert.strictEqual(rb, true, `Phải ROLLBACK khi ${label}`);
  }
  console.log('✅ [PASS 2/10] Chặn chốt đơn thiếu SĐT / Địa chỉ "Chưa rõ" / Tỉnh "Chưa rõ" (HTTP 400 + ROLLBACK)!');

  // 3. Double-click guard -> 409 ROLLBACK, NO VietShip call, NO duplicate msg
  let fetchCalled = false;
  global.fetch = async () => { fetchCalled = true; };
  pool.connect = async () => ({
    query: async (sql) => {
      if (sql.includes('UPDATE orders')) return { rows: [] };
      if (sql.includes('SELECT id, order_code')) {
        return { rows: [{ id: 10, order_code: 'ORD_ZL_10', status: 'pushed_to_vietship' }] };
      }
      return { rows: [] };
    },
    release: () => {}
  });
  const res3 = makeRes();
  await confirmOrder({ params: { orderId: '10' }, body: {} }, res3);
  assert.strictEqual(res3.statusCode, 409);
  assert.strictEqual(res3.body.already_processed, true);
  assert.strictEqual(fetchCalled, false);
  console.log('✅ [PASS 3/10] Chống bấm đúp (WHERE status = draft) -> 409 ROLLBACK, không đẩy/nhắn lặp!');

  // 4. Mid-transaction failure -> ROLLBACK + release()
  let rolledBack4 = false;
  let released4 = false;
  pool.connect = async () => ({
    query: async (sql) => {
      if (sql === 'ROLLBACK') rolledBack4 = true;
      if (sql.includes('UPDATE orders')) {
        return { rows: [{ id: 11, order_code: 'ORD_ERR', status: 'processing', shipping_phone: '0905111222', shipping_address: '12 Chùa Bộc', shipping_city: 'Hà Nội' }] };
      }
      if (sql.includes('INSERT INTO order_items')) throw new Error('Simulated DB error');
      return { rows: [] };
    },
    release: () => { released4 = true; }
  });
  const res4 = makeRes();
  await confirmOrder({
    params: { orderId: '11' },
    body: { items: [{ sku: 'AW-HOOD-WCH-XL', quantity: 1, unit_price: 264000 }] }
  }, res4);
  assert.strictEqual(res4.statusCode, 500);
  assert.strictEqual(rolledBack4, true);
  assert.strictEqual(released4, true);
  console.log('✅ [PASS 4/10] Lỗi giữa transaction khi sửa sản phẩm -> ROLLBACK nguyên tử & giải phóng client!');

  // 5. VietShip offline -> still commits safely (200 OK, vietship_synced=false, no 500 crash)
  pool.connect = async () => ({
    query: async (sql) => {
      if (sql.includes('UPDATE orders')) {
        return {
          rows: [{
            id: 12,
            order_code: 'ORD_OFF',
            source_channel: 'facebook',
            customer_id: 1,
            status: 'processing',
            shipping_phone: '0905111222',
            shipping_address: '45 Lê Duẩn',
            shipping_city: 'Đà Nẵng',
            total_amount: 250000
          }]
        };
      }
      return { rows: [] };
    },
    release: () => {}
  });
  global.fetch = async () => { throw new Error('ECONNREFUSED 127.0.0.1:8001'); };
  const res5 = makeRes();
  await confirmOrder({ params: { orderId: '12' }, body: {} }, res5);
  assert.strictEqual(res5.statusCode, 200);
  assert.strictEqual(res5.body.success, true);
  assert.strictEqual(res5.body.vietship_synced, false);
  assert.strictEqual(res5.body.data.status, 'processing');
  console.log('✅ [PASS 5/10] VietShip tắt (Port 8001 offline) -> Vẫn chốt an toàn PROCESSING (200 OK)!');

  // 6. Bug 3 Fix: DB-level dedup lock on notification (ON CONFLICT DO NOTHING -> skips channel dispatch)
  let dispatchedSecondTime = false;
  global.fetch = async () => { dispatchedSecondTime = true; return { ok: true, json: async () => ({ success: true }) }; };
  pool.query = async (sql) => {
    if (sql.includes('FROM conversations')) return { rows: [{ id: 99, channel: 'zalo', channel_conversation_id: 'ZALO_UID_99' }] };
    if (sql.includes('ON CONFLICT')) return { rows: [] }; // Mô phỏng xung đột khóa external_message_id đã tồn tại
    return { rows: [] };
  };
  const dedupRes = await sendSystemNotificationToCustomer(5, 'zalo', 'Duplicate test', 'NOTIFY_TRACK_ORD_ZL_10');
  assert.strictEqual(dedupRes.notified, false);
  assert.strictEqual(dedupRes.duplicate_prevented, true);
  assert.strictEqual(dispatchedSecondTime, false, 'KHÔNG được gửi lặp tin nhắn ra Zalo/FB khi trùng external_message_id!');
  console.log('✅ [PASS 6/10] Khóa chống gửi trùng external_message_id (ON CONFLICT) -> Chặn 100% nhắn lặp vận đơn!');

  // 7. retryPushVietship -> Đẩy lại đơn PROCESSING thành công & tự nhắn báo khách
  pool.query = async (sql, params) => {
    if (sql.includes('FROM orders')) {
      return {
        rows: [{
          id: 12, order_code: 'ORD_OFF', source_channel: 'zalo', customer_id: 5,
          status: 'processing', shipping_address: '45 Lê Duẩn', shipping_city: 'Đà Nẵng', total_amount: 250000
        }]
      };
    }
    if (sql.includes('FROM conversations')) return { rows: [{ id: 99, channel: 'zalo', channel_conversation_id: 'ZALO_UID_99' }] };
    if (sql.includes('INSERT INTO messages')) return { rows: [{ id: 502, content: params[1] }] };
    return { rows: [] };
  };
  global.fetch = async (url) => {
    if (url.includes('/push-vietship')) {
      return { ok: true, json: async () => ({ success: true, vietship_order_id: 'VS_00012', tracking_code: 'VNPOST_VS_00012' }) };
    }
    return { ok: true, json: async () => ({ success: true }) };
  };
  const res7 = makeRes();
  await retryPushVietship({ params: { orderId: '12' } }, res7);
  assert.strictEqual(res7.statusCode, 200);
  assert.strictEqual(res7.body.success, true);
  assert.strictEqual(res7.body.vietship_synced, true);
  assert.strictEqual(res7.body.customer_notified, true);
  assert.strictEqual(res7.body.data.tracking_code, 'VNPOST_VS_00012');
  console.log('✅ [PASS 7/10] retryPushVietship -> Đẩy lại đơn PROCESSING sang VietShip & báo khách thành công!');

  // 8. cancelOrder draft -> 200 cancelled; non-draft -> 409
  pool.query = async (sql, params) => {
    if (params[0] === '20') return { rows: [{ id: 20, order_code: 'ORD_CAN', status: 'cancelled' }] };
    return { rows: [] };
  };
  const res8a = makeRes();
  await cancelOrder({ params: { orderId: '20' }, body: { reason: 'Khách đổi ý' } }, res8a);
  assert.strictEqual(res8a.statusCode, 200);
  assert.strictEqual(res8a.body.data.status, 'cancelled');
  const res8b = makeRes();
  await cancelOrder({ params: { orderId: '10' }, body: {} }, res8b);
  assert.strictEqual(res8b.statusCode, 409);
  console.log('✅ [PASS 8/10] cancelOrder hủy đơn draft -> cancelled (200), chặn hủy đơn đã chốt (409)!');

  // 9. getAllOrders -> Lọc đa kênh, trạng thái & tìm kiếm VNPOST/SKU
  let capSql = '';
  let capParams = [];
  pool.query = async (sql, params) => {
    capSql = sql;
    capParams = params;
    return { rows: [{ id: 10, order_code: 'ORD_ZL_10', source_channel: 'zalo', status: 'pushed_to_vietship', tracking_code: 'VNPOST_VS_00010' }] };
  };
  const res9 = makeRes();
  await getAllOrders({ query: { channel: 'zalo', status: 'pushed_to_vietship', q: 'VNPOST' } }, res9);
  assert.strictEqual(res9.statusCode, 200);
  assert(capSql.includes('o.source_channel = $1') && capSql.includes('o.status = $2') && capParams[2] === '%VNPOST%');
  console.log('✅ [PASS 9/10] getAllOrders -> Lọc đa kênh, trạng thái & tìm kiếm mã đơn / SĐT / SKU / VNPOST chuẩn!');

  // 10. getGoldSummary -> Tự tạo 3 Gold Views khi thiếu (42P01) & tổng hợp chính xác 4 thẻ KPI
  let createdViews = false;
  pool.query = async (sql) => {
    if (sql.includes('CREATE OR REPLACE VIEW v_orders_by_channel')) { createdViews = true; return { rows: [] }; }
    if (!createdViews && sql.includes('v_orders_by_channel')) { const e = new Error('missing view'); e.code = '42P01'; throw e; }
    if (sql.includes('v_orders_by_channel')) {
      return {
        rows: [
          { source_channel: 'zalo', total_orders: 3, draft_orders: 1, processing_orders: 0, pushed_orders: 2, cancelled_orders: 0, gross_revenue: '800000' },
          { source_channel: 'landing_page', total_orders: 2, draft_orders: 0, processing_orders: 0, pushed_orders: 2, cancelled_orders: 0, gross_revenue: '500000' }
        ]
      };
    }
    if (sql.includes('v_chat_conversion_rate')) return { rows: [{ channel: 'zalo', total_conversations: 4, converted_conversations: 3 }] };
    if (sql.includes('v_sync_audit_summary')) return { rows: [{ action: 'push_to_vietship', total_attempts: 4, success_count: 4, failed_count: 0, success_rate_pct: '100.00' }] };
    if (sql.includes('FROM customers')) return { rows: [{ unique_customers: 4 }] };
    return { rows: [] };
  };
  const res10 = makeRes();
  await getGoldSummary({}, res10);
  assert.strictEqual(res10.statusCode, 200);
  assert.strictEqual(createdViews, true);
  assert.strictEqual(res10.body.data.totals.total_orders, 5);
  assert.strictEqual(res10.body.data.totals.gross_revenue, 1300000);
  assert.strictEqual(res10.body.data.overall_conversion_pct, 75);
  assert.strictEqual(res10.body.data.vietship_sync.success_rate_pct, 100);
  console.log('✅ [PASS 10/10] getGoldSummary -> Tự khởi tạo 3 Gold Views & tính chuẩn 4 thẻ KPI!');

  global.fetch = origFetch;
  console.log('='.repeat(80));
  console.log('🎉 TẤT CẢ 10/10 KỊCH BẢN PHẢN BIỆN CHẶNG B & CHẶNG C ĐỀU VƯỢT QUA 100%!');
  console.log('='.repeat(80));
  process.exit(0);
})().catch((err) => {
  console.error('❌ TEST FAILED:', err);
  process.exit(1);
});

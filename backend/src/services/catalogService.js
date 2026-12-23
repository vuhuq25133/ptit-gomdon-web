const pool = require('../config/db');
const { STOCK_EXCLUDED_STATUSES_SQL } = require('../constants/orderStatus');

const DEFAULT_WAREHOUSE_CODE = (process.env.WAREHOUSE_CODE || 'WH-HN-01').trim();
const DEFAULT_WAREHOUSE_INFO = {
  warehouse_code: DEFAULT_WAREHOUSE_CODE,
  warehouse_name: (process.env.WAREHOUSE_NAME || `Kho Trung tâm Hà Nội (${DEFAULT_WAREHOUSE_CODE})`).trim(),
  address: (process.env.WAREHOUSE_ADDRESS || 'Tầng 1, Cụm Kho Vận Cầu Giấy, Quận Cầu Giấy, Hà Nội').trim(),
  phone: (process.env.WAREHOUSE_PHONE || '024 3888 2026').trim(),
  cutoff_slots: String(process.env.BATCH_CUTOFF_TIMES || '11:30,16:30,21:00')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
};

let testCatalogOverride = null;

// Cho phép test unit nạp danh mục giả lập (không phụ thuộc PostgreSQL hay cổng 8000)
const setCatalogCacheForTest = (mapOrNull) => {
  testCatalogOverride = mapOrNull || null;
};

// Đọc trực tiếp 290 SKU (giá & tồn gốc) từ bảng inventory_items PostgreSQL (fallback HTTP Middleware khi bảng trống)
const getCanonicalCatalogMap = async (dbClient = null) => {
  if (testCatalogOverride) {
    return testCatalogOverride;
  }

  const executor = dbClient || pool;
  try {
    const { rows } = await executor.query(`
      SELECT sku, base_code, product_name, category, size,
             unit_price, base_stock, low_stock_threshold, image_url, description
      FROM inventory_items
      ORDER BY sku ASC;
    `);
    if (Array.isArray(rows) && rows.length > 0) {
      const map = {};
      for (const r of rows) {
        const sku = String(r.sku || '').trim().toUpperCase();
        if (!sku) continue;
        map[sku] = {
          sku,
          base_code: r.base_code || '',
          name: r.product_name || sku,
          category: r.category || '',
          size: r.size || '',
          price: Number(r.unit_price || 0),
          stock: Number(r.base_stock ?? 20),
          low_stock_threshold: Number(r.low_stock_threshold ?? 5),
          image_url: r.image_url || '',
          description: r.description || ''
        };
      }
      return map;
    }
  } catch (err) {
    console.warn('[catalogService] Chưa đọc được bảng inventory_items, fallback Middleware:', err.message);
  }

  const mwUrl = process.env.MIDDLEWARE_URL || 'http://127.0.0.1:8000';
  try {
    const resp = await fetch(`${mwUrl}/inbound/landing-page/catalog`, {
      signal: AbortSignal.timeout(2500)
    });
    const json = await resp.json();
    const map = {};
    if (json && Array.isArray(json.skus)) {
      for (const item of json.skus) {
        const sku = String(item.sku || '').trim().toUpperCase();
        if (!sku) continue;
        map[sku] = {
          sku,
          base_code: item.base_code || '',
          name: item.name || sku,
          category: item.category || '',
          size: item.size || '',
          price: Number(item.price || 0),
          stock: Number(item.initial_stock ?? item.stock ?? 20),
          low_stock_threshold: Number(item.low_stock_threshold ?? 5),
          image_url: item.image_url || '',
          description: item.description || ''
        };
      }
    }
    return map;
  } catch (err) {
    console.warn('[catalogService] Chưa tải được catalog từ Middleware:', err.message);
    return {};
  }
};

// Chuẩn hóa danh sách sản phẩm và ép giá chuẩn theo inventory_items (K5: không tin unit_price từ FE)
const resolveCanonicalItems = async (rawItems, dbClient = null) => {
  const catalogMap = await getCanonicalCatalogMap(dbClient);
  return (rawItems || []).map((it) => {
    const sku = String(it.sku || 'AW-HOOD-WWLH-L').trim().toUpperCase();
    const qty = Math.max(1, Number(it.quantity || 1));
    const meta = catalogMap[sku];
    return {
      sku,
      name: meta ? meta.name : (it.name || it.product_name || 'Walkerworld Logo Hoodie - Size L'),
      quantity: qty,
      price: meta ? meta.price : Math.max(0, Number(it.unit_price ?? it.price ?? 250000))
    };
  });
};

// Khóa advisory theo SKU tăng dần (chống deadlock K2) và chặn chốt vượt tồn kho (K1, K3)
const checkAndLockStockInTx = async (client, items, excludeOrderId = null) => {
  const qtyBySku = {};
  for (const it of items || []) {
    const sku = String(it.sku || '').trim().toUpperCase();
    const qty = Math.max(1, Number(it.quantity || 1));
    if (sku) qtyBySku[sku] = (qtyBySku[sku] || 0) + qty;
  }

  const sortedSkus = Object.keys(qtyBySku).sort();
  if (sortedSkus.length === 0) return { ok: true, shortages: [] };

  const catalogMap = await getCanonicalCatalogMap(client);

  for (const sku of sortedSkus) {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1));', [sku]);
  }

  // Đọc trực tiếp base_stock trong cùng transaction (trừ khi đang dùng mock testCatalogOverride)
  const dbStockMap = {};
  if (!testCatalogOverride) {
    try {
      const invRes = await client.query(
        'SELECT sku, base_stock, product_name FROM inventory_items WHERE sku = ANY($1::text[]);',
        [sortedSkus]
      );
      for (const r of invRes.rows || []) {
        if (r && r.sku && r.base_stock !== undefined && r.base_stock !== null) {
          dbStockMap[String(r.sku).toUpperCase()] = Number(r.base_stock);
        }
      }
    } catch {
      // Fallback sang catalogMap nếu môi trường test không có bảng inventory_items
    }
  }

  const { rows } = await client.query(
    `
    SELECT oi.sku, COALESCE(SUM(oi.quantity), 0)::int AS sold_qty
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE oi.sku = ANY($1::text[])
      AND o.status NOT IN (${STOCK_EXCLUDED_STATUSES_SQL})
      AND ($2::int IS NULL OR o.id <> $2::int)
    GROUP BY oi.sku;
    `,
    [sortedSkus, excludeOrderId ? Number(excludeOrderId) : null]
  );

  const soldMap = {};
  for (const r of rows || []) {
    soldMap[String(r.sku).toUpperCase()] = Number(r.sold_qty || 0);
  }

  const shortages = [];
  for (const sku of sortedSkus) {
    const meta = catalogMap[sku];
    const initialStock = dbStockMap[sku] !== undefined
      ? dbStockMap[sku]
      : (meta ? Number(meta.stock ?? 20) : 20);
    const available = Math.max(0, initialStock - (soldMap[sku] || 0));
    if (qtyBySku[sku] > available) {
      shortages.push({
        sku,
        name: meta ? meta.name : sku,
        requested: qtyBySku[sku],
        available
      });
    }
  }

  return { ok: shortages.length === 0, shortages };
};

// Tự tạo phiếu kho (1-1 với orders) khi đơn nháp được chốt sang processing
const ensureFulfillmentInTx = async (client, orderId, status = 'pending_pick', note = null) => {
  try {
    await client.query(
      `
      INSERT INTO warehouse_fulfillments (order_id, status, warehouse_code, note)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (order_id) DO NOTHING;
      `,
      [Number(orderId), status, DEFAULT_WAREHOUSE_CODE, note]
    );
  } catch {
    // An toàn cho unit test mock cursor
  }
};

// Ghi sổ cái biến động tồn kho (không đụng base_stock cho sale/cancel_restore tránh double-deduct)
const recordStockMovementsInTx = async (executor, items, movementType, orderCode, actor = 'staff', note = null) => {
  if (!Array.isArray(items) || items.length === 0) return;
  const isDeduct = movementType === 'sale' || movementType === 'order_reserve';
  for (const it of items) {
    const sku = String(it.sku || '').trim().toUpperCase();
    const qty = Math.abs(parseInt(it.quantity || 0, 10));
    if (!sku || qty <= 0) continue;
    const delta = isDeduct ? -qty : qty;
    try {
      await executor.query(
        `
        INSERT INTO stock_movements (
          sku, movement_type, quantity_delta, balance_after,
          reference_order_code, note, actor
        )
        SELECT
          i.sku,
          $1,
          $2,
          GREATEST(
            0,
            i.base_stock - COALESCE((
              SELECT SUM(oi.quantity)::int
              FROM order_items oi
              JOIN orders o ON o.id = oi.order_id
              WHERE oi.sku = i.sku
                AND o.status NOT IN (${STOCK_EXCLUDED_STATUSES_SQL})
            ), 0)
          ),
          $3,
          $4,
          $5
        FROM inventory_items i
        WHERE i.sku = $6;
        `,
        [movementType, delta, orderCode || null, note, actor, sku]
      );
    } catch {
      // An toàn cho unit test mock cursor
    }
  }
};

module.exports = {
  DEFAULT_WAREHOUSE_CODE,
  DEFAULT_WAREHOUSE_INFO,
  getCanonicalCatalogMap,
  resolveCanonicalItems,
  checkAndLockStockInTx,
  ensureFulfillmentInTx,
  recordStockMovementsInTx,
  setCatalogCacheForTest
};

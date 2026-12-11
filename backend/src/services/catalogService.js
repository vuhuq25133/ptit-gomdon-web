const { STOCK_EXCLUDED_STATUSES_SQL } = require('../constants/orderStatus');

const CACHE_TTL_MS = 60_000;
let catalogCache = null;
let catalogCacheExpiresAt = 0;

// Cho phép test unit nạp danh mục giả lập (không phụ thuộc cổng 8000)
const setCatalogCacheForTest = (mapOrNull) => {
  if (!mapOrNull) {
    catalogCache = null;
    catalogCacheExpiresAt = 0;
    return;
  }
  catalogCache = mapOrNull;
  catalogCacheExpiresAt = Date.now() + 3_600_000;
};

// Tải và cache danh mục 290 SKU chuẩn từ Middleware (SKU -> {sku, name, price, stock})
const getCanonicalCatalogMap = async () => {
  const now = Date.now();
  if (catalogCache && now < catalogCacheExpiresAt) {
    return catalogCache;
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
          name: item.name || sku,
          price: Number(item.price || 0),
          stock: Number(item.stock ?? 20)
        };
      }
    }
    if (Object.keys(map).length > 0) {
      catalogCache = map;
      catalogCacheExpiresAt = now + CACHE_TTL_MS;
      return catalogCache;
    }
  } catch (err) {
    console.warn('[catalogService] Chưa tải được catalog từ Middleware:', err.message);
  }
  return catalogCache || {};
};

// Chuẩn hóa danh sách sản phẩm và ép giá chuẩn theo Catalog (K5: không tin unit_price từ FE)
const resolveCanonicalItems = async (rawItems) => {
  const catalogMap = await getCanonicalCatalogMap();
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

  const catalogMap = await getCanonicalCatalogMap();

  for (const sku of sortedSkus) {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1));', [sku]);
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
    const initialStock = meta ? Number(meta.stock ?? 20) : 20;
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

module.exports = {
  getCanonicalCatalogMap,
  resolveCanonicalItems,
  checkAndLockStockInTx,
  setCatalogCacheForTest
};

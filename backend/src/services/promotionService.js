class PromotionError extends Error {
  constructor(message, status = 400, code = 'INVALID_PROMOTION') {
    super(message);
    this.name = 'PromotionError';
    this.status = status;
    this.code = code;
  }
}

function isWithinSchedule(promo, now) {
  if (promo.starts_at && new Date(promo.starts_at) > now) return false;
  if (promo.ends_at && new Date(promo.ends_at) < now) return false;
  return true;
}

function computeSingleDiscount(promo, baseAmount) {
  const ptype = String(promo.promo_type || '').toLowerCase();
  const val = Number(promo.discount_value || 0);
  const maxDisc = promo.max_discount !== null && promo.max_discount !== undefined
    ? Number(promo.max_discount)
    : null;

  let disc = 0;
  if (ptype === 'percent' || ptype === 'bulk_tier') {
    disc = Math.round((baseAmount * val) / 100);
  } else if (ptype === 'fixed') {
    disc = Math.round(val);
  }
  if (maxDisc !== null && Number.isFinite(maxDisc)) {
    disc = Math.min(disc, maxDisc);
  }
  return Math.max(0, Math.min(disc, baseAmount));
}

// Tính giá đơn hàng 100% server-side từ bảng promotions (mua nhiều giảm giá + mã voucher thủ công)
async function calculatePricingInDb(executor, items, promotionCode = null) {
  const list = Array.isArray(items) ? items : [];
  const subtotal = list.reduce(
    (sum, it) => sum + Number(it.price ?? it.unit_price ?? 0) * Math.max(1, Number(it.quantity || 1)),
    0
  );
  const totalQty = list.reduce((sum, it) => sum + Math.max(1, Number(it.quantity || 1)), 0);
  const cleanCode = String(promotionCode || '').trim().toUpperCase();
  const now = new Date();

  let rows = [];
  try {
    const res = await executor.query(`
      SELECT id, code, name, description, promo_type, discount_value,
             min_order_amount, min_total_qty, max_discount,
             usage_limit, used_count, is_auto, is_active, starts_at, ends_at
      FROM promotions
      WHERE is_active = TRUE
      ORDER BY is_auto DESC, min_total_qty DESC, discount_value DESC;
    `);
    rows = res?.rows || [];
  } catch {
    rows = [];
  }

  // Nếu bảng promotions chưa có dữ liệu (VD: unit test mock) và không nhập mã thủ công -> giữ nguyên giá gốc
  if (rows.length === 0 && !cleanCode) {
    return {
      subtotal_amount: subtotal,
      total_qty: totalQty,
      bulk_promo_code: null,
      bulk_promo_name: null,
      bulk_discount_amount: 0,
      voucher_code: null,
      voucher_name: null,
      voucher_discount_amount: 0,
      discount_amount: 0,
      total_amount: subtotal,
      promotion_code: null,
      applied_codes: [],
      next_bulk_tier: null
    };
  }

  // 1. Tự chọn bậc mua nhiều giảm giá tốt nhất
  let bestBulk = null;
  let bulkDiscount = 0;
  for (const p of rows) {
    if (!p.is_auto || !isWithinSchedule(p, now)) continue;
    if (totalQty < Number(p.min_total_qty || 1)) continue;
    if (subtotal < Number(p.min_order_amount || 0)) continue;
    const cand = computeSingleDiscount(p, subtotal);
    if (cand > bulkDiscount) {
      bulkDiscount = cand;
      bestBulk = p;
    }
  }

  // 2. Xác thực mã voucher thủ công (nếu nhân viên / khách có nhập)
  let appliedVoucher = null;
  let voucherDiscount = 0;
  if (cleanCode) {
    const matched = rows.find((p) => String(p.code || '').toUpperCase() === cleanCode);
    if (!matched) {
      throw new PromotionError(`Mã giảm giá '${cleanCode}' không tồn tại hoặc đã ngừng áp dụng.`);
    }
    if (matched.is_auto) {
      throw new PromotionError(`Chương trình '${cleanCode}' được áp dụng tự động theo số lượng, không cần nhập tay.`);
    }
    if (!isWithinSchedule(matched, now)) {
      throw new PromotionError(`Mã giảm giá '${cleanCode}' chưa đến hạn hoặc đã hết hạn sử dụng.`);
    }
    const limit = matched.usage_limit !== null && matched.usage_limit !== undefined ? Number(matched.usage_limit) : null;
    const used = Number(matched.used_count || 0);
    if (limit !== null && used >= limit) {
      throw new PromotionError(`Mã giảm giá '${cleanCode}' đã hết lượt sử dụng (${used}/${limit}).`, 409, 'PROMOTION_EXHAUSTED');
    }
    const minAmt = Number(matched.min_order_amount || 0);
    if (subtotal < minAmt) {
      throw new PromotionError(
        `Mã '${cleanCode}' yêu cầu đơn tối thiểu ${minAmt.toLocaleString('vi-VN')}đ (hiện tại ${subtotal.toLocaleString('vi-VN')}đ).`
      );
    }
    const minQty = Number(matched.min_total_qty || 1);
    if (totalQty < minQty) {
      throw new PromotionError(`Mã '${cleanCode}' yêu cầu tối thiểu ${minQty} sản phẩm (hiện tại ${totalQty}).`);
    }
    const afterBulk = Math.max(0, subtotal - bulkDiscount);
    voucherDiscount = computeSingleDiscount(matched, afterBulk);
    appliedVoucher = matched;
  }

  // Trần an toàn tối đa 50% tổng đơn và không âm
  const maxAllowed = subtotal > 0 ? Math.round(subtotal * 0.5) : 0;
  const totalDiscount = Math.min(bulkDiscount + voucherDiscount, maxAllowed, subtotal);
  const finalTotal = Math.max(0, subtotal - totalDiscount);

  const appliedCodes = [];
  if (bestBulk && bulkDiscount > 0) appliedCodes.push(String(bestBulk.code));
  if (appliedVoucher && voucherDiscount > 0) appliedCodes.push(String(appliedVoucher.code));

  const autoCandidates = rows
    .filter((p) => p.is_auto && isWithinSchedule(p, now))
    .sort((a, b) => Number(a.min_total_qty || 1) - Number(b.min_total_qty || 1));
  let nextBulkTier = null;
  for (const cand of autoCandidates) {
    const reqQty = Number(cand.min_total_qty || 1);
    if (totalQty < reqQty) {
      nextBulkTier = {
        code: cand.code,
        name: cand.name,
        min_total_qty: reqQty,
        remaining_qty: reqQty - totalQty,
        discount_value: Number(cand.discount_value)
      };
      break;
    }
  }

  return {
    subtotal_amount: subtotal,
    total_qty: totalQty,
    bulk_promo_code: bestBulk && bulkDiscount > 0 ? String(bestBulk.code) : null,
    bulk_promo_name: bestBulk && bulkDiscount > 0 ? String(bestBulk.name) : null,
    bulk_discount_amount: bulkDiscount,
    voucher_code: appliedVoucher ? String(appliedVoucher.code) : null,
    voucher_name: appliedVoucher ? String(appliedVoucher.name) : null,
    voucher_discount_amount: voucherDiscount,
    discount_amount: totalDiscount,
    total_amount: finalTotal,
    promotion_code: appliedCodes.length > 0 ? appliedCodes.join('+').slice(0, 50) : null,
    applied_codes: appliedCodes,
    next_bulk_tier: nextBulkTier
  };
}

// Tăng nguyên tử used_count trong cùng transaction chốt đơn (chống vượt usage_limit)
async function consumePromotionUsageInTx(client, voucherCode) {
  const cleanCode = String(voucherCode || '').trim().toUpperCase();
  if (!cleanCode) return null;
  const { rows } = await client.query(
    `
    UPDATE promotions
    SET used_count = used_count + 1,
        updated_at = NOW()
    WHERE UPPER(code) = $1
      AND is_active = TRUE
      AND is_auto = FALSE
      AND (usage_limit IS NULL OR used_count < usage_limit)
    RETURNING id, code, used_count, usage_limit;
    `,
    [cleanCode]
  );
  if (!rows || rows.length === 0) {
    throw new PromotionError(
      `Mã giảm giá '${cleanCode}' đã hết lượt sử dụng hoặc không còn hiệu lực.`,
      409,
      'PROMOTION_EXHAUSTED'
    );
  }
  return rows[0];
}

module.exports = {
  PromotionError,
  calculatePricingInDb,
  consumePromotionUsageInTx
};

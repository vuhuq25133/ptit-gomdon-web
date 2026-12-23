const pool = require('../config/db');

const ALLOWED_PROMO_TYPES = ['percent', 'fixed', 'bulk_tier'];

// GET /api/promotions - Danh sách chương trình khuyến mãi (admin thấy tất cả, staff/warehouse chỉ thấy đang bật)
const listPromotions = async (req, res) => {
  const isAdmin = req.user?.role === 'admin';
  try {
    const whereClause = isAdmin ? '' : 'WHERE is_active = TRUE';
    const { rows } = await pool.query(`
      SELECT id, code, name, description, promo_type, discount_value,
             min_order_amount, min_total_qty, max_discount,
             usage_limit, used_count, is_auto, is_active, starts_at, ends_at,
             created_at, updated_at
      FROM promotions
      ${whereClause}
      ORDER BY is_auto DESC, is_active DESC, id ASC;
    `);
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// POST /api/promotions - Tạo chương trình khuyến mãi hoặc mã giảm giá mới (chỉ admin)
const createPromotion = async (req, res) => {
  const b = req.body || {};
  const code = String(b.code || '').trim().toUpperCase().replace(/\s+/g, '_');
  const name = String(b.name || '').trim();
  const description = String(b.description || '').trim();
  const promoType = String(b.promo_type || 'percent').trim().toLowerCase();
  const discountValue = Number(b.discount_value);
  const minOrderAmount = Number(b.min_order_amount || 0);
  const minTotalQty = Math.max(1, parseInt(b.min_total_qty || '1', 10) || 1);
  const maxDiscount = b.max_discount !== undefined && b.max_discount !== null && b.max_discount !== ''
    ? Number(b.max_discount)
    : null;
  const usageLimit = b.usage_limit !== undefined && b.usage_limit !== null && b.usage_limit !== ''
    ? parseInt(b.usage_limit, 10)
    : null;
  const isAuto = Boolean(b.is_auto || promoType === 'bulk_tier');
  const isActive = b.is_active !== undefined ? Boolean(b.is_active) : true;
  const startsAt = b.starts_at || null;
  const endsAt = b.ends_at || null;

  if (!code || code.length < 3 || code.length > 50 || !/^[A-Z0-9_-]+$/.test(code)) {
    return res.status(400).json({ success: false, error: 'Mã khuyến mãi phải dài 3-50 ký tự (chỉ gồm chữ hoa, số, _, -).' });
  }
  if (!name) {
    return res.status(400).json({ success: false, error: 'Vui lòng nhập tên chương trình khuyến mãi.' });
  }
  if (!ALLOWED_PROMO_TYPES.includes(promoType)) {
    return res.status(400).json({ success: false, error: 'Loại khuyến mãi chỉ chấp nhận percent, fixed hoặc bulk_tier.' });
  }
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return res.status(400).json({ success: false, error: 'Giá trị giảm phải lớn hơn 0.' });
  }
  if ((promoType === 'percent' || promoType === 'bulk_tier') && discountValue > 50) {
    return res.status(400).json({ success: false, error: 'Mức giảm phần trăm tối đa là 50%.' });
  }
  if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit <= 0)) {
    return res.status(400).json({ success: false, error: 'Giới hạn lượt dùng phải là số nguyên dương.' });
  }

  try {
    const { rows } = await pool.query(
      `
      INSERT INTO promotions (
        code, name, description, promo_type, discount_value,
        min_order_amount, min_total_qty, max_discount, usage_limit,
        is_auto, is_active, starts_at, ends_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *;
      `,
      [
        code, name, description, promoType, discountValue,
        Math.max(0, minOrderAmount), minTotalQty, maxDiscount, usageLimit,
        isAuto, isActive, startsAt, endsAt
      ]
    );
    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, error: `Mã khuyến mãi '${code}' đã tồn tại.` });
    }
    return res.status(500).json({ success: false, error: err.message });
  }
};

// PATCH /api/promotions/:id - Bật/tắt hoặc cập nhật thông tin khuyến mãi (chỉ admin)
const updatePromotion = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'ID khuyến mãi không hợp lệ.' });
  }
  const b = req.body || {};
  const sets = [];
  const params = [];
  const addSet = (col, val) => {
    params.push(val);
    sets.push(`${col} = $${params.length}`);
  };

  if (b.name !== undefined) addSet('name', String(b.name).trim());
  if (b.description !== undefined) addSet('description', String(b.description).trim());
  if (b.discount_value !== undefined) {
    const v = Number(b.discount_value);
    if (!Number.isFinite(v) || v <= 0) {
      return res.status(400).json({ success: false, error: 'Giá trị giảm phải lớn hơn 0.' });
    }
    addSet('discount_value', v);
  }
  if (b.min_order_amount !== undefined) addSet('min_order_amount', Math.max(0, Number(b.min_order_amount || 0)));
  if (b.min_total_qty !== undefined) addSet('min_total_qty', Math.max(1, parseInt(b.min_total_qty, 10) || 1));
  if (b.max_discount !== undefined) {
    addSet('max_discount', b.max_discount === null || b.max_discount === '' ? null : Number(b.max_discount));
  }
  if (b.usage_limit !== undefined) {
    addSet('usage_limit', b.usage_limit === null || b.usage_limit === '' ? null : parseInt(b.usage_limit, 10));
  }
  if (b.is_active !== undefined) addSet('is_active', Boolean(b.is_active));
  if (b.starts_at !== undefined) addSet('starts_at', b.starts_at || null);
  if (b.ends_at !== undefined) addSet('ends_at', b.ends_at || null);

  if (sets.length === 0) {
    return res.status(400).json({ success: false, error: 'Không có trường nào để cập nhật.' });
  }
  sets.push('updated_at = NOW()');
  params.push(id);

  try {
    const existingRes = await pool.query('SELECT id, promo_type FROM promotions WHERE id = $1 LIMIT 1;', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy chương trình khuyến mãi.' });
    }
    const existingType = String(existingRes.rows[0].promo_type || '').toLowerCase();
    if (b.discount_value !== undefined) {
      const v = Number(b.discount_value);
      if ((existingType === 'percent' || existingType === 'bulk_tier') && v > 50) {
        return res.status(400).json({ success: false, error: 'Mức giảm phần trăm tối đa là 50%.' });
      }
    }
    const { rows } = await pool.query(
      `UPDATE promotions SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *;`,
      params
    );
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// DELETE /api/promotions/:id - Xóa cứng mã chưa từng sử dụng (used_count = 0), chặn 409 nếu đã có đơn áp dụng
const deletePromotion = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'ID khuyến mãi không hợp lệ.' });
  }
  try {
    const curRes = await pool.query('SELECT id, code, used_count FROM promotions WHERE id = $1 LIMIT 1;', [id]);
    if (curRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy chương trình khuyến mãi.' });
    }
    const row = curRes.rows[0];
    const used = Number(row.used_count || 0);
    if (used > 0) {
      return res.status(409).json({
        success: false,
        error: `Mã '${row.code}' đã phát sinh ${used} lượt sử dụng, không thể xóa cứng. Vui lòng chọn Tạm dừng để bảo toàn lịch sử đối soát.`
      });
    }
    await pool.query('DELETE FROM promotions WHERE id = $1;', [id]);
    return res.json({ success: true, deleted_id: id, code: row.code });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = { listPromotions, createPromotion, updatePromotion, deletePromotion };

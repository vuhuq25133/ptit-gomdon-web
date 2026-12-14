// Tiện ích dựng truy vấn lọc, tìm kiếm substring (kể cả ngày/giờ VN), sắp xếp và phân trang cho bảng orders

const ORDER_SORT_COLUMNS = {
  created_at: 'o.created_at',
  updated_at: 'COALESCE(o.updated_at, o.created_at)',
  order_code: 'o.order_code',
  source_channel: 'o.source_channel',
  shipping_name: 'o.shipping_name',
  total_amount: 'o.total_amount',
  status: 'o.status'
};

// Dựng mệnh đề ILIKE theo từng nhóm cột hoặc toàn bộ (khớp chuỗi con ngày/giờ giờ Việt Nam +07:00)
const buildOrderSearchClause = (searchBy, p) => {
  const dateClause = `(
    to_char(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI:SS DD/MM/YYYY') ILIKE ${p}
    OR to_char(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI DD-MM-YYYY') ILIKE ${p}
    OR to_char(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY/MM/DD HH24:MI:SS') ILIKE ${p}
    OR to_char(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') ILIKE ${p}
  )`;
  const codeClause = `(o.order_code ILIKE ${p} OR COALESCE(o.source_order_id, '') ILIKE ${p})`;
  const customerClause = `(
    o.shipping_name ILIKE ${p} OR o.shipping_phone ILIKE ${p}
    OR COALESCE(o.shipping_address, '') ILIKE ${p} OR COALESCE(o.shipping_city, '') ILIKE ${p}
  )`;
  const trackingClause = `(COALESCE(o.tracking_code, '') ILIKE ${p} OR COALESCE(o.vietship_order_id, '') ILIKE ${p})`;
  const skuClause = `EXISTS (SELECT 1 FROM order_items oi2 WHERE oi2.order_id = o.id AND (oi2.sku ILIKE ${p} OR oi2.product_name ILIKE ${p}))`;
  const totalClause = `CAST(o.total_amount AS TEXT) ILIKE ${p}`;

  switch (searchBy) {
    case 'order_code': return codeClause;
    case 'customer': return customerClause;
    case 'tracking': return trackingClause;
    case 'sku': return skuClause;
    case 'date': return dateClause;
    case 'total': return totalClause;
    default:
      return `(${codeClause} OR ${customerClause} OR ${trackingClause} OR ${skuClause} OR ${dateClause} OR ${totalClause} OR COALESCE(o.note, '') ILIKE ${p})`;
  }
};

// Chuẩn hóa tham số query từ GET /api/orders -> WHERE, ORDER BY, LIMIT/OFFSET an toàn
const buildOrdersListQuery = (query = {}) => {
  const channel = query.channel ? String(query.channel).trim().toLowerCase() : '';
  const status = query.status ? String(query.status).trim().toLowerCase() : '';
  const q = String(query.q ?? query.keyword ?? '').trim();
  const searchBy = String(query.searchBy || 'all').trim().toLowerCase();

  const rawSortBy = String(query.sortBy || 'created_at').trim().toLowerCase();
  const sortBy = ORDER_SORT_COLUMNS[rawSortBy] ? rawSortBy : 'created_at';
  const sortExpr = ORDER_SORT_COLUMNS[sortBy];
  const rawDir = String(query.sortDir ?? query.typeSort ?? 'desc').trim().toLowerCase();
  const sortDir = rawDir === 'asc' ? 'ASC' : 'DESC';

  const page = Math.max(1, parseInt(String(query.page || '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit || '10'), 10) || 10));
  const offset = (page - 1) * limit;

  const conditions = [];
  const params = [];
  if (channel && channel !== 'all') { params.push(channel); conditions.push(`o.source_channel = $${params.length}`); }
  if (status && status !== 'all') { params.push(status); conditions.push(`o.status = $${params.length}`); }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(buildOrderSearchClause(searchBy, `$${params.length}`));
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
    queryParams: [...params, limit, offset],
    limitIdx: params.length + 1,
    offsetIdx: params.length + 2,
    sortBy,
    sortExpr,
    sortDir,
    page,
    limit,
    offset
  };
};

module.exports = {
  ORDER_SORT_COLUMNS,
  buildOrderSearchClause,
  buildOrdersListQuery
};

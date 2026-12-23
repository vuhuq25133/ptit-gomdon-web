// Tiện ích phân trang & tìm kiếm ngày/giờ chuẩn dùng chung cho Đơn gom (/api/orders) và Kho (/api/warehouse/*)

const parsePagination = (query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) => {
  const page = Math.max(1, parseInt(String(query.page || '1'), 10) || 1);
  const rawLimit = parseInt(String(query.limit || String(defaultLimit)), 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const offset = (page - 1) * limit;
  const q = String(query.q ?? query.keyword ?? '').trim();
  return { page, limit, offset, q };
};

const buildPaginationMeta = (total, page, limit) => {
  const safeTotal = Math.max(0, Number(total || 0));
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    total: safeTotal,
    page: safePage,
    limit,
    totalPages,
    pagination: { page: safePage, limit, total: safeTotal, totalPages }
  };
};

const paginateArray = (items = [], page = 1, limit = 20) => {
  const meta = buildPaginationMeta(items.length, page, limit);
  const start = (meta.page - 1) * meta.limit;
  const sliced = items.slice(start, start + meta.limit);
  return {
    ...meta,
    count: sliced.length,
    data: sliced
  };
};

// Mệnh đề tìm kiếm chuỗi con ngày/giờ theo múi giờ Việt Nam (+07:00)
const buildVnDateSearchSql = (colExpr, paramPlaceholder) => `(
  to_char(${colExpr} AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI:SS DD/MM/YYYY') ILIKE ${paramPlaceholder}
  OR to_char(${colExpr} AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI DD-MM-YYYY') ILIKE ${paramPlaceholder}
  OR to_char(${colExpr} AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY/MM/DD HH24:MI:SS') ILIKE ${paramPlaceholder}
  OR to_char(${colExpr} AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') ILIKE ${paramPlaceholder}
)`;

module.exports = {
  parsePagination,
  buildPaginationMeta,
  paginateArray,
  buildVnDateSearchSql
};

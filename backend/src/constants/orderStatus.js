// Hằng số trạng thái đơn hàng dùng chung giữa các controller & truy vấn tồn kho (G10, K3)
const ACTIVE_STATUSES = [
  'draft',
  'processing',
  'dispatching',
  'pushed_to_vietship',
  'packed',
  'shipping',
  'delivered'
];

// Mọi đơn ngoài nhóm này (từ 'processing' trở đi) đều đã giữ/trừ tồn kho (Inventory Reservation)
const STOCK_EXCLUDED_STATUSES = ['draft', 'cancelled', 'returned'];

// Đơn được phép hủy nội bộ trước khi bàn giao VietShip
const CANCELLABLE_STATUSES = ['draft', 'processing'];

const toSqlInList = (statuses) => statuses.map((s) => `'${s}'`).join(', ');

module.exports = {
  ACTIVE_STATUSES,
  STOCK_EXCLUDED_STATUSES,
  CANCELLABLE_STATUSES,
  ACTIVE_STATUSES_SQL: toSqlInList(ACTIVE_STATUSES),
  STOCK_EXCLUDED_STATUSES_SQL: toSqlInList(STOCK_EXCLUDED_STATUSES),
  CANCELLABLE_STATUSES_SQL: toSqlInList(CANCELLABLE_STATUSES)
};

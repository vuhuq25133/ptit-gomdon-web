const express = require('express');
const {
  getCatalog,
  getAllOrders,
  getGoldSummary,
  getDraftOrder,
  confirmOrder,
  cancelOrder,
  retryPushVietship
} = require('../controllers/orderController');

const router = express.Router();

// GET  /api/orders                         – Danh sách tổng hợp đơn hàng đa kênh (Task C.1)
router.get('/', getAllOrders);

// GET  /api/orders/gold-summary            – Thống kê tầng Gold từ 3 SQL Views (Task C.2)
router.get('/gold-summary', getGoldSummary);

// GET  /api/orders/catalog                 – Lấy danh mục 290 SKU chuẩn kèm tồn kho live
router.get('/catalog', getCatalog);

// GET  /api/orders/draft/:customerId       – Lấy đơn nháp theo customer & kênh hội thoại
router.get('/draft/:customerId', getDraftOrder);

// POST /api/orders/:orderId/confirm        – Chốt đơn (Transaction) -> Đẩy VietShip -> Báo vận đơn khách
router.post('/:orderId/confirm', confirmOrder);

// POST /api/orders/:orderId/cancel         – Hủy đơn nháp khi khách đổi ý (Task B.1)
router.post('/:orderId/cancel', cancelOrder);

// POST /api/orders/:orderId/push-vietship  – Đẩy lại đơn đã chốt sang VietShip nếu kho vừa bật lại
router.post('/:orderId/push-vietship', retryPushVietship);

module.exports = router;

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

router.get('/', getAllOrders);
router.get('/gold-summary', getGoldSummary);
router.get('/catalog', getCatalog);
router.get('/draft/:customerId', getDraftOrder);
router.post('/:orderId/confirm', confirmOrder);
router.post('/:orderId/cancel', cancelOrder);
router.post('/:orderId/push-vietship', retryPushVietship);

module.exports = router;

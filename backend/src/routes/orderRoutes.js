const express = require('express');
const {
  getCatalog,
  getAllOrders,
  getGoldSummary,
  getDraftContext,
  getDraftOrder,
  applyDraftConflict,
  saveDraftOrder,
  confirmOrder,
  cancelOrder,
  retryPushVietship
} = require('../controllers/orderController');

const router = express.Router();

router.get('/', getAllOrders);
router.get('/gold-summary', getGoldSummary);
router.get('/catalog', getCatalog);
router.get('/draft-context', getDraftContext);
router.get('/draft/:customerId', getDraftOrder);
router.post('/:orderId/apply-conflict', applyDraftConflict);
router.put('/:orderId/draft', saveDraftOrder);
router.post('/:orderId/confirm', confirmOrder);
router.post('/:orderId/cancel', cancelOrder);
router.post('/:orderId/push-vietship', retryPushVietship);

module.exports = router;

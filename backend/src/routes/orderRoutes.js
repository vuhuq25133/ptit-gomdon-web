const express = require('express');
const { requireAdmin } = require('../middleware/authMiddleware');
const {
  getCatalog,
  getAllOrders,
  getOrderDetail,
  getGoldSummary,
  getDraftContext,
  getDraftOrder,
  applyDraftConflict,
  saveDraftOrder,
  confirmOrder,
  cancelOrder,
  expressPushOrder,
  getPendingBatchSummary,
  dispatchPendingBatch
} = require('../controllers/orderController');

const router = express.Router();

router.get('/', getAllOrders);
router.get('/gold-summary', getGoldSummary);
router.get('/catalog', getCatalog);
router.get('/batch/summary', getPendingBatchSummary);
router.post('/batch/dispatch', requireAdmin, dispatchPendingBatch);
router.get('/draft-context', getDraftContext);
router.get('/draft/:customerId', getDraftOrder);
router.get('/:orderId', getOrderDetail);
router.post('/:orderId/apply-conflict', applyDraftConflict);
router.put('/:orderId/draft', saveDraftOrder);
router.post('/:orderId/confirm', confirmOrder);
router.post('/:orderId/cancel', cancelOrder);
router.post('/:orderId/express-push', requireAdmin, expressPushOrder);
router.post('/:orderId/push-vietship', requireAdmin, expressPushOrder);

module.exports = router;

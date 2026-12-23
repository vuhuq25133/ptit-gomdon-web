const express = require('express');
const { requireAdmin, requireWarehouseOrAdmin } = require('../middleware/authMiddleware');
const {
  getCatalog,
  getAllOrders,
  getOrderDetail,
  getGoldSummary,
  getPeriodicAnalytics,
  exportPeriodicCsv,
  getDraftContext,
  getDraftOrder,
  previewOrderPricing,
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
router.get('/analytics/periodic', requireAdmin, getPeriodicAnalytics);
router.get('/analytics/export.csv', requireAdmin, exportPeriodicCsv);
router.get('/catalog', getCatalog);
router.post('/preview-pricing', previewOrderPricing);
router.get('/batch/summary', getPendingBatchSummary);
router.post('/batch/dispatch', requireWarehouseOrAdmin, dispatchPendingBatch);
router.get('/draft-context', getDraftContext);
router.get('/draft/:customerId', getDraftOrder);
router.get('/:orderId', getOrderDetail);
router.post('/:orderId/apply-conflict', applyDraftConflict);
router.put('/:orderId/draft', saveDraftOrder);
router.post('/:orderId/confirm', confirmOrder);
router.post('/:orderId/cancel', cancelOrder);
router.post('/:orderId/express-push', requireWarehouseOrAdmin, expressPushOrder);
router.post('/:orderId/push-vietship', requireWarehouseOrAdmin, expressPushOrder);

module.exports = router;

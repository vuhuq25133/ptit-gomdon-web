// Facade gộp export cho orderRoutes & bộ test (tách riêng Query, Analytics, Mutation và Batch)
const queryCtrl = require('./orderQueryController');
const analyticsCtrl = require('./orderAnalyticsController');
const mutationCtrl = require('./orderMutationController');
const batchCtrl = require('./orderBatchController');

module.exports = {
  getCatalog: analyticsCtrl.getCatalog,
  getGoldSummary: analyticsCtrl.getGoldSummary,
  getPeriodicAnalytics: analyticsCtrl.getPeriodicAnalytics,
  exportPeriodicCsv: analyticsCtrl.exportPeriodicCsv,
  getAllOrders: queryCtrl.getAllOrders,
  getOrderDetail: queryCtrl.getOrderDetail,
  getDraftContext: queryCtrl.getDraftContext,
  getDraftOrder: queryCtrl.getDraftOrder,
  previewOrderPricing: mutationCtrl.previewOrderPricing,
  applyDraftConflict: mutationCtrl.applyDraftConflict,
  saveDraftOrder: mutationCtrl.saveDraftOrder,
  confirmOrder: mutationCtrl.confirmOrder,
  cancelOrder: mutationCtrl.cancelOrder,
  expressPushOrder: batchCtrl.expressPushOrder,
  retryPushVietship: batchCtrl.expressPushOrder,
  getPendingBatchSummary: batchCtrl.getPendingBatchSummary,
  dispatchPendingBatch: batchCtrl.dispatchPendingBatch
};

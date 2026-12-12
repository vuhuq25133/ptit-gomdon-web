// Facade gộp export cho orderRoutes & bộ test (tách riêng Query, Mutation và Batch)
const queryCtrl = require('./orderQueryController');
const mutationCtrl = require('./orderMutationController');
const batchCtrl = require('./orderBatchController');

module.exports = {
  getCatalog: queryCtrl.getCatalog,
  getAllOrders: queryCtrl.getAllOrders,
  getOrderDetail: queryCtrl.getOrderDetail,
  getGoldSummary: queryCtrl.getGoldSummary,
  getDraftContext: queryCtrl.getDraftContext,
  getDraftOrder: queryCtrl.getDraftOrder,
  applyDraftConflict: mutationCtrl.applyDraftConflict,
  saveDraftOrder: mutationCtrl.saveDraftOrder,
  confirmOrder: mutationCtrl.confirmOrder,
  cancelOrder: mutationCtrl.cancelOrder,
  expressPushOrder: batchCtrl.expressPushOrder,
  retryPushVietship: batchCtrl.expressPushOrder,
  getPendingBatchSummary: batchCtrl.getPendingBatchSummary,
  dispatchPendingBatch: batchCtrl.dispatchPendingBatch
};

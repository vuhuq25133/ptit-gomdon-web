const express = require('express');
const {
  listInventory,
  importOrAdjustStock,
  listStockMovements,
  listFulfillments,
  updateFulfillmentStatus
} = require('../controllers/warehouseController');

const router = express.Router();

router.get('/inventory', listInventory);
router.post('/import', importOrAdjustStock);
router.get('/movements', listStockMovements);
router.get('/fulfillments', listFulfillments);
router.post('/fulfillments/:orderId/status', updateFulfillmentStatus);

module.exports = router;

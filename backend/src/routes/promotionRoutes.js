const express = require('express');
const { requireAdmin } = require('../middleware/authMiddleware');
const { listPromotions, createPromotion, updatePromotion, deletePromotion } = require('../controllers/promotionController');

const router = express.Router();

router.get('/', listPromotions);
router.post('/', requireAdmin, createPromotion);
router.patch('/:id', requireAdmin, updatePromotion);
router.delete('/:id', requireAdmin, deletePromotion);

module.exports = router;

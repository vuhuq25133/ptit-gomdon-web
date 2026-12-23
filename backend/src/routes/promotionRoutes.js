const express = require('express');
const { requireAdmin } = require('../middleware/authMiddleware');
const { listPromotions, createPromotion, updatePromotion } = require('../controllers/promotionController');

const router = express.Router();

router.get('/', listPromotions);
router.post('/', requireAdmin, createPromotion);
router.patch('/:id', requireAdmin, updatePromotion);

module.exports = router;

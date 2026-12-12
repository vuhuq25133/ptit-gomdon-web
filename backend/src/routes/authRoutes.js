const express = require('express');
const { login, logout, getMe, getSession } = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', login);
router.post('/logout', logout);
router.get('/session', getSession);
router.get('/me', requireAuth, getMe);

module.exports = router;

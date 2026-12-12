const express = require('express');
const { getMiddlewareBaseUrl, buildMiddlewareHeaders } = require('../services/middlewareClient');

const router = express.Router();

// POST /api/admin/dlq/replay — Proxy phục hồi DLQ sang Middleware (chỉ admin qua requireAdmin)
router.post('/dlq/replay', async (_req, res) => {
  try {
    const resp = await fetch(`${getMiddlewareBaseUrl()}/admin/dlq/replay`, {
      method: 'POST',
      headers: buildMiddlewareHeaders({ 'Content-Type': 'application/json' }),
      signal: AbortSignal.timeout(8000)
    });
    const data = await resp.json();
    return res.status(resp.status).json(data);
  } catch (err) {
    return res.status(503).json({ success: false, error: `Chưa kết nối dịch vụ quản trị DLQ (${err.message})` });
  }
});

module.exports = router;

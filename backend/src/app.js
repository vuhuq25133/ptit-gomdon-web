const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const conversationRoutes = require('./routes/conversationRoutes');
const messageRoutes = require('./routes/messageRoutes');
const orderRoutes = require('./routes/orderRoutes');
const bffOpenApiSpec = require('./docs/bffOpenApiSpec');
const { requireAuth, requireAdmin } = require('./middleware/authMiddleware');
const { maskPhonesInText } = require('./utils/maskPhone');

const app = express();

// Nhận diện đúng client IP & HTTPS khi đứng sau reverse proxy / Cloudflare Tunnel / Render
app.set('trust proxy', 1);

// HTTP security headers (tắt CSP để tránh xung đột ảnh avatar & inline style của Vite/Tailwind)
app.use(helmet({ contentSecurityPolicy: false }));

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Cho phép Swagger UI hợp nhất trên Middleware (:8000/docs) gọi thử BFF trong môi trường phát triển
if (process.env.NODE_ENV !== 'production') {
  for (const devOrigin of ['http://localhost:8000', 'http://127.0.0.1:8000']) {
    if (!allowedOrigins.includes(devOrigin)) allowedOrigins.push(devOrigin);
  }
}

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// Health check & đặc tả OpenAPI công khai (được gộp vào trang Swagger chung tại :8000/docs)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'gomdon-backend', port: process.env.PORT || 4000 });
});

app.get('/api/openapi.json', (_req, res) => {
  res.json(bffOpenApiSpec);
});

app.get('/api-docs', (_req, res) => {
  const middlewareBase = (process.env.MIDDLEWARE_URL || 'http://localhost:8000').replace(/\/+$/, '');
  res.redirect(`${middlewareBase}/docs`);
});

// Nhóm route xác thực (login/logout công khai; /me kiểm tra qua requireAuth)
app.use('/api/auth', authRoutes);

// Nhóm route quản trị (bắt buộc admin)
app.use('/api/admin', requireAuth, requireAdmin, adminRoutes);

// Nhóm route nghiệp vụ Web Hub (bắt buộc đăng nhập qua JWT Cookie httpOnly)
app.use('/api/conversations', requireAuth, conversationRoutes);
app.use('/api/conversations', requireAuth, messageRoutes);
app.use('/api/orders', requireAuth, orderRoutes);

// Tách riêng JSON 404 cho /api/* trước khi fallback sang SPA index.html
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, error: 'Route API không tồn tại.' });
});

// Single-Port Bundle (benchmark Musi): production phục vụ luôn bản build React trên 1 cổng duy nhất
if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(__dirname, '../../frontend/dist');
  const indexHtml = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(indexHtml);
      }
      return next();
    });
  }
}

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route không tồn tại.' });
});

// Global Error Handler: che SĐT trong log server và ẩn stacktrace khi NODE_ENV=production
app.use((err, _req, res, _next) => {
  const safeMsg = maskPhonesInText(err?.message || 'Unknown error');
  console.error('[GOMDON BFF ERROR]:', safeMsg);
  const isProd = process.env.NODE_ENV === 'production';
  return res.status(err?.status || 500).json({
    success: false,
    error: isProd ? 'Lỗi hệ thống nội bộ.' : safeMsg
  });
});

module.exports = app;

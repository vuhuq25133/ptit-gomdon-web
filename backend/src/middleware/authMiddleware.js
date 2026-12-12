const jwt = require('jsonwebtoken');

const AUTH_COOKIE_NAME = 'gomdon_token';

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret) {
    throw new Error('JWT_SECRET chưa được cấu hình trong .env');
  }
  return secret;
}

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.username,
      role: user.role,
      display_name: user.display_name
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
  );
}

function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 12 * 60 * 60 * 1000
  };
}

// Giải mã nhẹ Cookie JWT (trả null nếu chưa đăng nhập/hết hạn — dùng cho /api/auth/session)
function decodeAuthCookie(req) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, getJwtSecret());
    return {
      username: payload.sub,
      role: payload.role,
      display_name: payload.display_name || payload.sub,
      is_admin: payload.role === 'admin'
    };
  } catch {
    return null;
  }
}

// Tầng 1: Bắt buộc đăng nhập hợp lệ qua Cookie JWT httpOnly (chặn 401)
function requireAuth(req, res, next) {
  const user = decodeAuthCookie(req);
  if (!user) {
    return res.status(401).json({ success: false, error: 'Chưa đăng nhập hoặc phiên đã hết hạn.' });
  }
  req.user = user;
  return next();
}

// Tầng 2: Chỉ cho phép tài khoản quản trị (admin) thực hiện Gom đợt & Replay DLQ (chặn 403)
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: 'Chưa đăng nhập.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Không đủ quyền hạn: Chỉ Quản trị viên (admin) mới được thực hiện thao tác này.'
    });
  }
  return next();
}

module.exports = {
  AUTH_COOKIE_NAME,
  signAuthToken,
  getAuthCookieOptions,
  decodeAuthCookie,
  requireAuth,
  requireAdmin
};

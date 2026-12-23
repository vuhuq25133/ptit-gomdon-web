const bcrypt = require('bcryptjs');
const {
  AUTH_COOKIE_NAME,
  signAuthToken,
  getAuthCookieOptions,
  decodeAuthCookie
} = require('../middleware/authMiddleware');
const {
  getRateLimitCount,
  incrementRateLimit,
  clearRateLimit
} = require('../services/redisRateLimit');

const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8l1T5v2pA4d7a0i0fB3b1N5fJ9Q1uG';

function loadConfiguredAccounts() {
  const accounts = [];
  const adminUser = (process.env.ADMIN_USER || '').trim().toLowerCase();
  const adminHash = (process.env.ADMIN_PASS_HASH || '').trim();
  if (adminUser && adminHash) {
    accounts.push({ username: adminUser, hash: adminHash, role: 'admin', display_name: 'Quản trị viên' });
  }

  const warehouseUser = (process.env.WAREHOUSE_USER || '').trim().toLowerCase();
  const warehouseHash = (process.env.WAREHOUSE_PASS_HASH || '').trim();
  if (warehouseUser && warehouseHash) {
    accounts.push({ username: warehouseUser, hash: warehouseHash, role: 'warehouse', display_name: 'Quản lý kho' });
  }

  const staffUser = (process.env.STAFF_USER || '').trim().toLowerCase();
  const staffHash = (process.env.STAFF_PASS_HASH || '').trim();
  if (staffUser && staffHash) {
    accounts.push({ username: staffUser, hash: staffHash, role: 'staff', display_name: 'Nhân viên chốt đơn' });
  }
  return accounts;
}

function getClientIp(req) {
  return String(req.ip || req.socket?.remoteAddress || 'unknown').replace(/^::ffff:/, '');
}

// POST /api/auth/login - Xác thực tài khoản .env (bcrypt), chống brute-force Redis, cấp JWT Cookie httpOnly
const login = async (req, res, next) => {
  try {
    const maxAttempts = parseInt(process.env.LOGIN_RATE_LIMIT_MAX || '5', 10);
    const windowSeconds = parseInt(process.env.LOGIN_RATE_LIMIT_WINDOW_SECONDS || '60', 10);
    const clientIp = getClientIp(req);

    const failedCount = await getRateLimitCount('login', clientIp);
    if (failedCount >= maxAttempts) {
      return res.status(429).json({
        success: false,
        error: `Bạn đã đăng nhập sai quá ${maxAttempts} lần. Vui lòng thử lại sau ${windowSeconds} giây.`
      });
    }

    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' });
    }

    const accounts = loadConfiguredAccounts();
    const matched = accounts.find((acc) => acc.username === username);
    const passwordOk = await bcrypt.compare(password, matched ? matched.hash : DUMMY_BCRYPT_HASH);

    if (!matched || !passwordOk) {
      const nextCount = await incrementRateLimit('login', clientIp, windowSeconds);
      if (nextCount > maxAttempts) {
        return res.status(429).json({
          success: false,
          error: `Bạn đã đăng nhập sai quá ${maxAttempts} lần. Vui lòng thử lại sau ${windowSeconds} giây.`
        });
      }
      return res.status(401).json({ success: false, error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
    }

    await clearRateLimit('login', clientIp);
    const userInfo = {
      username: matched.username,
      role: matched.role,
      display_name: matched.display_name,
      is_admin: matched.role === 'admin',
      is_warehouse: matched.role === 'warehouse'
    };
    const token = signAuthToken(userInfo);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    return res.json({ success: true, user: userInfo });
  } catch (err) {
    return next(err);
  }
};

// POST /api/auth/logout - Xóa cookie phiên đăng nhập
const logout = (_req, res) => {
  const { maxAge: _ignore, ...clearOpts } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOpts);
  return res.json({ success: true });
};

// GET /api/auth/me - Trả thông tin người dùng hiện tại (bắt buộc đăng nhập -> 401 nếu chưa login)
const getMe = (req, res) => {
  return res.json({ success: true, user: req.user });
};

// GET /api/auth/session - Kiểm tra phiên khi mở trang (luôn trả 200 để tránh báo đỏ 401 trong Console)
const getSession = (req, res) => {
  const user = decodeAuthCookie(req);
  return res.json({ success: true, authenticated: Boolean(user), user });
};

module.exports = { login, logout, getMe, getSession };

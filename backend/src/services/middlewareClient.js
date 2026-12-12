// Helper gọi nội bộ sang Middleware kèm khóa X-Internal-API-Key (chỉ giữ phía server BFF)
const getMiddlewareBaseUrl = () => (process.env.MIDDLEWARE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

const buildMiddlewareHeaders = (extra = {}) => {
  const headers = { ...extra };
  const apiKey = (process.env.INTERNAL_API_KEY || '').trim();
  if (apiKey) {
    headers['X-Internal-API-Key'] = apiKey;
  }
  return headers;
};

module.exports = { getMiddlewareBaseUrl, buildMiddlewareHeaders };

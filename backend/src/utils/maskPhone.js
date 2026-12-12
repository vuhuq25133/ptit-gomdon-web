const VN_PHONE_IN_TEXT_RE = /(?<!\d)((?:\+84|84|0)[35789][\d\s.-]{7,10}\d)(?!\d)/g;

// Che SĐT khách hàng tránh lộ PII ở log và bảng danh sách (0905111222 -> 0905***222)
function maskPhone(phone) {
  if (!phone) return phone ?? '';
  const raw = String(phone).trim();
  if (!raw || raw.includes('*') || raw.includes('#')) return raw;
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 7) return `${digits.slice(0, 4)}***${digits.slice(-3)}`;
  if (digits.length >= 4) return `${digits.slice(0, 2)}***${digits.slice(-1)}`;
  return '***';
}

function maskPhonesInText(text) {
  if (!text) return '';
  return String(text).replace(VN_PHONE_IN_TEXT_RE, (m) => maskPhone(m));
}

module.exports = { maskPhone, maskPhonesInText };

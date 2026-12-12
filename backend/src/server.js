const app = require('./app');

const PORT = parseInt(process.env.PORT || '4000', 10);
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log('='.repeat(60));
  console.log(`[GOMDON BACKEND] Khởi động thành công (${process.env.NODE_ENV || 'development'})`);
  console.log(`   * BFF API:  http://${HOST}:${PORT}/api`);
  console.log(`   * Health:   http://${HOST}:${PORT}/api/health`);
  console.log('='.repeat(60));
});

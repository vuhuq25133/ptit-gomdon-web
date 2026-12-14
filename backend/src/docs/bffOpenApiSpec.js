// Đặc tả OpenAPI 3.0 của tầng Web Hub BFF (:4000) — gộp vào Swagger UI hợp nhất (:8000/docs)

const BFF_PORT = process.env.PORT || 4000;

const qParam = (name, type, description, extra = {}) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema: { type, ...extra }
});

const pathIdParam = (name, description) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'integer', minimum: 1 }
});

const T_AUTH = '7. Web Hub - Xác thực (Auth)';
const T_CHAT = '8. Web Hub - Hộp thư Chat 2 chiều';
const T_ORDERS = '9. Web Hub - Đơn hàng, Phân trang & KPI';
const T_ADMIN = '10. Nội bộ & Quản trị (Admin / Internal)';
const T_HEALTH = '11. Hệ thống (Health)';

const bffOpenApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Gom Đơn Hub - Web BFF API',
    version: '2.0.0',
    description: 'Tầng Web Hub BFF (:4000) phục vụ hộp thư 2 chiều, quản lý đơn hàng (phân trang, sort, tìm kiếm substring), gom đợt và KPI tầng Gold.'
  },
  servers: [
    { url: `http://127.0.0.1:${BFF_PORT}`, description: `Web Hub BFF (127.0.0.1:${BFF_PORT} — dùng khi mở 127.0.0.1:8000/docs)` },
    { url: `http://localhost:${BFF_PORT}`, description: `Web Hub BFF (localhost:${BFF_PORT} — dùng khi mở localhost:8000/docs)` }
  ],
  components: {
    schemas: {
      BffLoginPayload: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'admin' },
          password: { type: 'string', example: 'Admin@2026' }
        }
      },
      BffSendMessagePayload: {
        type: 'object',
        required: ['content'],
        properties: {
          content: { type: 'string', example: 'Dạ shop đã nhận đơn và đang đóng gói ạ.' }
        }
      },
      BffUpdateOrderPayload: {
        type: 'object',
        properties: {
          shipping_name: { type: 'string', example: 'Trần Minh Khôi' },
          shipping_phone: { type: 'string', example: '0988776655' },
          shipping_address: { type: 'string', example: '88 Cầu Giấy' },
          shipping_city: { type: 'string', example: 'Hà Nội' },
          note: { type: 'string', example: 'Giao giờ hành chính' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                sku: { type: 'string', example: 'AW-JKT-CLV1-L' },
                quantity: { type: 'integer', example: 1 }
              }
            }
          }
        }
      }
    }
  },
  paths: {
    '/api/auth/login': {
      post: {
        tags: [T_AUTH],
        summary: 'Đăng nhập Web Hub (cấp Cookie JWT HttpOnly + SameSite=Strict)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffLoginPayload' } } }
        },
        responses: { 200: { description: 'Đăng nhập thành công' }, 401: { description: 'Sai tài khoản/mật khẩu' }, 429: { description: 'Vượt giới hạn thử sai' } }
      }
    },
    '/api/auth/me': {
      get: {
        tags: [T_AUTH],
        summary: 'Kiểm tra phiên đăng nhập và vai trò (admin / staff)',
        responses: { 200: { description: 'Phiên hợp lệ' }, 401: { description: 'Chưa đăng nhập' } }
      }
    },
    '/api/auth/logout': {
      post: {
        tags: [T_AUTH],
        summary: 'Đăng xuất và xóa Cookie JWT',
        responses: { 200: { description: 'Đã đăng xuất' } }
      }
    },
    '/api/conversations': {
      get: {
        tags: [T_CHAT],
        summary: 'Danh sách hội thoại Facebook/Zalo sắp theo tin nhắn mới nhất',
        responses: { 200: { description: 'Danh sách hội thoại kèm last_message_id và trạng thái đơn' } }
      }
    },
    '/api/conversations/{conversationId}/messages': {
      get: {
        tags: [T_CHAT],
        summary: 'Lịch sử tin nhắn 2 chiều của một cuộc hội thoại',
        parameters: [pathIdParam('conversationId', 'ID cuộc hội thoại')],
        responses: { 200: { description: 'Danh sách tin nhắn theo thứ tự thời gian' } }
      },
      post: {
        tags: [T_CHAT],
        summary: 'Nhân viên gửi tin nhắn phản hồi về Facebook Messenger / Zalo',
        parameters: [pathIdParam('conversationId', 'ID cuộc hội thoại')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffSendMessagePayload' } } }
        },
        responses: { 200: { description: 'Đã gửi và lưu tin nhắn' } }
      }
    },
    '/api/orders': {
      get: {
        tags: [T_ORDERS],
        summary: 'Danh sách đơn hàng 5 kênh (phân trang, sắp xếp, tìm kiếm substring ngày-giờ/mã/SKU)',
        parameters: [
          qParam('page', 'integer', 'Trang hiện tại (>= 1)', { default: 1, minimum: 1 }),
          qParam('limit', 'integer', 'Số bản ghi mỗi trang (1..100)', { default: 10, minimum: 1, maximum: 100 }),
          qParam('channel', 'string', 'Lọc theo kênh bán', { enum: ['all', 'landing_page', 'facebook', 'zalo', 'shopee', 'tiktok'], default: 'all' }),
          qParam('status', 'string', 'Lọc theo trạng thái đơn', {
            enum: ['all', 'draft', 'processing', 'dispatching', 'pushed_to_vietship', 'packed', 'shipping', 'delivered', 'returned', 'cancelled'],
            default: 'all'
          }),
          qParam('q', 'string', 'Từ khóa tìm kiếm substring (VD: 12/12, 12-12, 17:49, LP0001, 0915, AW-HOOD, VNPOST...)'),
          qParam('searchBy', 'string', 'Phạm vi tìm kiếm từ khóa', {
            enum: ['all', 'date', 'order_code', 'customer', 'sku', 'tracking', 'total'],
            default: 'all'
          }),
          qParam('sortBy', 'string', 'Cột sắp xếp (whitelist chống SQLi)', {
            enum: ['created_at', 'updated_at', 'order_code', 'source_channel', 'shipping_name', 'total_amount', 'status'],
            default: 'created_at'
          }),
          qParam('sortDir', 'string', 'Chiều sắp xếp', { enum: ['desc', 'asc'], default: 'desc' })
        ],
        responses: { 200: { description: 'Danh sách đơn đã che PII SĐT kèm metadata phân trang (total, totalPages, page, limit)' } }
      }
    },
    '/api/orders/{orderId}': {
      get: {
        tags: [T_ORDERS],
        summary: 'Chi tiết 1 đơn hàng (trả SĐT đầy đủ cho nhân viên đã đăng nhập)',
        parameters: [pathIdParam('orderId', 'ID đơn hàng')],
        responses: { 200: { description: 'Chi tiết đơn hàng và danh sách sản phẩm' }, 404: { description: 'Không tìm thấy đơn' } }
      },
      put: {
        tags: [T_ORDERS],
        summary: 'Lưu chỉnh sửa đơn nháp (địa chỉ, SĐT, danh sách SKU/số lượng)',
        parameters: [pathIdParam('orderId', 'ID đơn nháp')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffUpdateOrderPayload' } } }
        },
        responses: { 200: { description: 'Đã cập nhật đơn nháp' } }
      }
    },
    '/api/orders/{orderId}/confirm': {
      post: {
        tags: [T_ORDERS],
        summary: 'Chốt đơn nháp -> processing (giữ tồn kho có khóa SKU chờ gom đợt)',
        parameters: [pathIdParam('orderId', 'ID đơn nháp')],
        responses: { 200: { description: 'Đã chốt vào hàng chờ gom đợt' }, 409: { description: 'Vượt tồn kho hoặc trạng thái không hợp lệ' } }
      }
    },
    '/api/orders/{orderId}/cancel': {
      post: {
        tags: [T_ORDERS],
        summary: 'Hủy đơn nháp hoặc đơn chờ gom đợt (tự nhả tồn kho & xóa phiên Redis)',
        parameters: [pathIdParam('orderId', 'ID đơn hàng')],
        responses: { 200: { description: 'Đã hủy đơn' }, 409: { description: 'Không thể hủy đơn đã bàn giao VietShip' } }
      }
    },
    '/api/orders/{orderId}/express-push': {
      post: {
        tags: [T_ORDERS],
        summary: 'Đẩy Hỏa tốc ngay 1 đơn sang VietShip (chỉ admin)',
        parameters: [pathIdParam('orderId', 'ID đơn ở trạng thái processing')],
        responses: { 200: { description: 'Đã đẩy VietShip và xếp FIFO báo mã vận đơn' }, 403: { description: 'Yêu cầu quyền admin' } }
      }
    },
    '/api/orders/batch/summary': {
      get: {
        tags: [T_ORDERS],
        summary: 'Thống kê đơn chờ gom đợt, dự kiến gộp kiện và đếm ngược Cut-off',
        responses: { 200: { description: 'Thông tin đợt gom vận chuyển' } }
      }
    },
    '/api/orders/batch/dispatch': {
      post: {
        tags: [T_ORDERS],
        summary: 'Gom kiện xuyên kênh và đẩy toàn bộ đợt chờ sang VietShip (chỉ admin)',
        responses: { 200: { description: 'Kết quả đẩy đợt và số kiện tiết kiệm được' }, 403: { description: 'Yêu cầu quyền admin' } }
      }
    },
    '/api/orders/gold-summary': {
      get: {
        tags: [T_ORDERS],
        summary: 'Tổng hợp KPI tầng Gold (doanh thu, tỷ lệ chuyển đổi, đơn theo 5 kênh)',
        responses: { 200: { description: 'Dữ liệu KPI tầng Gold' } }
      }
    },
    '/api/orders/catalog': {
      get: {
        tags: [T_ORDERS],
        summary: 'Danh mục 290 SKU AW Store kèm tồn kho live (khả dụng / giữ nháp / đã xuất)',
        responses: { 200: { description: 'Danh mục 290 SKU live' } }
      }
    },
    '/api/orders/draft-context': {
      get: {
        tags: [T_ORDERS],
        summary: 'Lấy đơn nháp Silver kèm trạng thái 4 ô Slot-Filling từ Redis',
        parameters: [
          qParam('channel', 'string', 'Kênh hội thoại', { enum: ['facebook', 'zalo'] }),
          qParam('sender_id', 'string', 'PSID Facebook hoặc UID Zalo'),
          qParam('customer_id', 'integer', 'ID khách hàng (nếu đã định danh)')
        ],
        responses: { 200: { description: 'Đơn Silver và ngữ cảnh Redis draft_ctx' } }
      }
    },
    '/api/admin/replay-dlq': {
      post: {
        tags: [T_ADMIN],
        summary: 'Phát lại các bản tin lỗi trong Dead Letter Queue từ Web Hub (chỉ admin)',
        responses: { 200: { description: 'Đã đẩy lại bản tin từ DLQ' }, 403: { description: 'Yêu cầu quyền admin' } }
      }
    },
    '/api/health': {
      get: {
        tags: [T_HEALTH],
        summary: 'Kiểm tra trạng thái dịch vụ Web Hub BFF (:4000)',
        responses: { 200: { description: 'BFF đang hoạt động ổn định' } }
      }
    }
  }
};

module.exports = bffOpenApiSpec;

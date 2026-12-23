// Đặc tả OpenAPI 3.0 của tầng Web Hub BFF (:4000) - hiển thị trên Swagger UI (:8000/docs)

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
const T_ORDERS = '9. Web Hub - Đơn hàng, Kho, Khuyến mãi & Thống kê';
const T_ADMIN = '10. Nội bộ & Quản trị (Admin / Internal)';
const T_HEALTH = '11. Hệ thống (Health)';

const bffOpenApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Gom Đơn Hub - Web BFF API',
    version: '2.1.0',
    description: 'Tầng Web Hub BFF (:4000) phục vụ 3 vai trò (admin / warehouse / staff), hộp thư 2 chiều, đơn hàng, quản lý kho & đóng gói 5 kênh, khuyến mãi và thống kê định kỳ (Tuần tối đa 12 tuần / Tháng / Quý + lọc kênh + CSV).'
  },
  servers: [
    { url: `http://127.0.0.1:${BFF_PORT}`, description: `Web Hub BFF (127.0.0.1:${BFF_PORT} - dùng khi mở 127.0.0.1:8000/docs)` },
    { url: `http://localhost:${BFF_PORT}`, description: `Web Hub BFF (localhost:${BFF_PORT} - dùng khi mở localhost:8000/docs)` }
  ],
  components: {
    schemas: {
      BffLoginPayload: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'admin' },
          password: { type: 'string', example: 'your_password' }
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
          note: { type: 'string', example: 'Gọi trước khi giao' },
          promotion_code: { type: 'string', example: 'AW50' },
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
      },
      BffPreviewPricingPayload: {
        type: 'object',
        required: ['items'],
        properties: {
          promotion_code: { type: 'string', example: 'AW50' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                sku: { type: 'string', example: 'AW-SHIRT-WOWST-S' },
                quantity: { type: 'integer', example: 2 }
              }
            }
          }
        }
      },
      BffApplyConflictPayload: {
        type: 'object',
        required: ['field'],
        properties: {
          field: { type: 'string', enum: ['phone', 'address'] },
          apply: { type: 'boolean', example: true },
          sender_id: { type: 'string', example: '29140543502205631' }
        }
      },
      BffStockImportPayload: {
        type: 'object',
        required: ['sku', 'quantity_delta'],
        properties: {
          sku: { type: 'string', example: 'AW-SHIRT-WUTJ-L' },
          movement_type: { type: 'string', enum: ['import', 'adjust'], default: 'import' },
          quantity_delta: { type: 'integer', example: 20 },
          unit_price: { type: 'number', example: 636000 },
          note: { type: 'string', example: 'Nhập bổ sung lô cuối tuần' }
        }
      },
      BffFulfillmentStatusPayload: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['pending_pick', 'picking', 'packed_ready', 'handed_over'] },
          package_weight_gram: { type: 'integer', example: 650 },
          packer_name: { type: 'string', example: 'Quản lý kho' },
          note: { type: 'string', example: 'Đã đóng thùng chuẩn chống sốc' }
        }
      },
      BffCreatePromotionPayload: {
        type: 'object',
        required: ['code', 'name', 'promo_type', 'discount_value'],
        properties: {
          code: { type: 'string', example: 'TET2026' },
          name: { type: 'string', example: 'Ưu đãi Tết giảm 100k' },
          description: { type: 'string', example: 'Áp dụng cho đơn từ 600.000đ' },
          promo_type: { type: 'string', enum: ['percent', 'fixed', 'bulk_tier'] },
          discount_value: { type: 'number', example: 100000 },
          min_order_amount: { type: 'number', example: 600000 },
          min_total_qty: { type: 'integer', example: 1 },
          max_discount: { type: 'number', example: 100000 },
          usage_limit: { type: 'integer', example: 50 },
          is_auto: { type: 'boolean', example: false }
        }
      },
      BffUpdatePromotionPayload: {
        type: 'object',
        properties: {
          name: { type: 'string', example: 'Giảm ngay 50.000đ' },
          description: { type: 'string', example: 'Cập nhật mô tả chương trình' },
          discount_value: { type: 'number', example: 50000 },
          min_order_amount: { type: 'number', example: 400000 },
          min_total_qty: { type: 'integer', example: 1 },
          max_discount: { type: 'number', example: 50000 },
          usage_limit: { type: 'integer', example: 100 },
          is_active: { type: 'boolean', example: true }
        }
      }
    }
  },
  paths: {
    '/api/auth/login': {
      post: {
        tags: [T_AUTH],
        summary: 'Đăng nhập Web Hub (cấp Cookie JWT HttpOnly + SameSite=Strict cho 3 vai trò)',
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
        summary: 'Kiểm tra phiên đăng nhập và vai trò (admin / warehouse / staff)',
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
        summary: 'Danh sách hội thoại Facebook/Zalo sắp theo tin nhắn mới nhất (staff & admin)',
        responses: { 200: { description: 'Danh sách hội thoại kèm trạng thái đơn' }, 403: { description: 'Chặn vai trò warehouse' } }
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
        summary: 'Danh sách đơn hàng 5 kênh (phân trang, sắp xếp, tìm kiếm substring, kèm trạng thái kho & khuyến mãi)',
        parameters: [
          qParam('page', 'integer', 'Trang hiện tại (>= 1)', { default: 1, minimum: 1 }),
          qParam('limit', 'integer', 'Số bản ghi mỗi trang (1..100)', { default: 10, minimum: 1, maximum: 100 }),
          qParam('channel', 'string', 'Lọc theo kênh bán', { enum: ['all', 'landing_page', 'facebook', 'zalo', 'shopee', 'tiktok'], default: 'all' }),
          qParam('status', 'string', 'Lọc theo trạng thái đơn', {
            enum: ['all', 'draft', 'processing', 'dispatching', 'pushed_to_vietship', 'packed', 'shipping', 'delivered', 'returned', 'cancelled'],
            default: 'all'
          }),
          qParam('q', 'string', 'Từ khóa tìm kiếm substring (ngày-giờ, mã đơn, SĐT, SKU, vận đơn)'),
          qParam('searchBy', 'string', 'Phạm vi tìm kiếm', {
            enum: ['all', 'date', 'order_code', 'customer', 'sku', 'tracking', 'total'],
            default: 'all'
          }),
          qParam('sortBy', 'string', 'Cột sắp xếp (whitelist chống SQLi)', {
            enum: ['created_at', 'updated_at', 'order_code', 'source_channel', 'shipping_name', 'total_amount', 'status'],
            default: 'created_at'
          }),
          qParam('sortDir', 'string', 'Chiều sắp xếp', { enum: ['desc', 'asc'], default: 'desc' })
        ],
        responses: { 200: { description: 'Danh sách đơn đã che PII SĐT kèm metadata phân trang' } }
      }
    },
    '/api/orders/preview-pricing': {
      post: {
        tags: [T_ORDERS],
        summary: 'Xem trước ưu đãi mua nhiều & kiểm tra mã giảm giá phía server cho Cột 3',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffPreviewPricingPayload' } } }
        },
        responses: { 200: { description: 'Chi tiết tạm tính, giảm mua nhiều, giảm voucher và tổng thanh toán' }, 400: { description: 'Mã giảm giá không hợp lệ' } }
      }
    },
    '/api/orders/{orderId}/apply-conflict': {
      post: {
        tags: [T_ORDERS],
        summary: 'Xử lý xung đột SĐT / địa chỉ mới từ hội thoại chat (áp dụng hoặc giữ nguyên)',
        parameters: [pathIdParam('orderId', 'ID đơn nháp')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffApplyConflictPayload' } } }
        },
        responses: { 200: { description: 'Đã xử lý xung đột trên đơn nháp & Redis' } }
      }
    },
    '/api/orders/{orderId}': {
      get: {
        tags: [T_ORDERS],
        summary: 'Chi tiết 1 đơn hàng (SĐT đầy đủ, trạng thái kho, giảm giá, số đơn khách quen)',
        parameters: [pathIdParam('orderId', 'ID đơn hàng')],
        responses: { 200: { description: 'Chi tiết đơn hàng' }, 404: { description: 'Không tìm thấy đơn' } }
      },
      put: {
        tags: [T_ORDERS],
        summary: 'Lưu chỉnh sửa đơn nháp (địa chỉ, SĐT, SKU/số lượng, mã voucher)',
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
        summary: 'Chốt đơn nháp -> processing (khóa kho + tính KM & trừ lượt voucher + tạo phiếu kho + ghi sổ cái)',
        parameters: [pathIdParam('orderId', 'ID đơn nháp')],
        responses: { 200: { description: 'Đã chốt vào hàng chờ gom đợt' }, 409: { description: 'Vượt tồn kho hoặc hết lượt voucher' } }
      }
    },
    '/api/orders/{orderId}/cancel': {
      post: {
        tags: [T_ORDERS],
        summary: 'Xóa đơn nháp (draft) hoặc hủy đơn chờ gom đợt (xóa phiếu kho & hoàn sổ cái cancel_restore)',
        parameters: [pathIdParam('orderId', 'ID đơn hàng')],
        responses: { 200: { description: 'Đã xóa/hủy đơn' }, 409: { description: 'Không thể hủy đơn đã bàn giao VietShip' } }
      }
    },
    '/api/orders/{orderId}/express-push': {
      post: {
        tags: [T_ORDERS],
        summary: 'Đẩy Hỏa tốc ngay 1 đơn sang VietShip (warehouse & admin; chặn staff 403)',
        parameters: [pathIdParam('orderId', 'ID đơn ở trạng thái processing')],
        responses: { 200: { description: 'Đã đẩy VietShip và xếp FIFO báo mã vận đơn' }, 403: { description: 'Yêu cầu quyền warehouse hoặc admin' } }
      }
    },
    '/api/orders/batch/summary': {
      get: {
        tags: [T_ORDERS],
        summary: 'Thống kê đơn chờ gom đợt (Storefront + FB + Zalo), dự kiến gộp kiện và đếm ngược Cut-off',
        responses: { 200: { description: 'Thông tin đợt gom vận chuyển' } }
      }
    },
    '/api/orders/batch/dispatch': {
      post: {
        tags: [T_ORDERS],
        summary: 'Gom kiện xuyên kênh và đẩy toàn bộ đợt chờ sang VietShip (warehouse & admin; chặn staff 403)',
        responses: { 200: { description: 'Kết quả đẩy đợt và số kiện tiết kiệm được' }, 403: { description: 'Yêu cầu quyền warehouse hoặc admin' } }
      }
    },
    '/api/orders/gold-summary': {
      get: {
        tags: [T_ORDERS],
        summary: 'Tổng hợp KPI tầng Gold thời gian thực (doanh thu, chuyển đổi, đồng bộ, tiết kiệm gom kiện & giảm giá)',
        responses: { 200: { description: 'Dữ liệu KPI tầng Gold' } }
      }
    },
    '/api/orders/analytics/periodic': {
      get: {
        tags: [T_ORDERS],
        summary: 'Thống kê định kỳ theo Tuần / Tháng / Quý từ Gold View v_periodic_revenue kèm lọc kênh & so sánh kỳ trước (chỉ admin)',
        parameters: [
          qParam('period', 'string', 'Mức kỳ báo cáo (week giới hạn tối đa 12 tuần)', { enum: ['week', 'month', 'quarter'], default: 'week' }),
          qParam('channel', 'string', 'Lọc theo kênh bán', { enum: ['all', 'landing_page', 'facebook', 'zalo', 'shopee', 'tiktok'], default: 'all' }),
          qParam('from', 'string', 'Ngày bắt đầu (YYYY-MM-DD)'),
          qParam('to', 'string', 'Ngày kết thúc (YYYY-MM-DD)')
        ],
        responses: { 200: { description: 'Chuỗi doanh thu định kỳ, so sánh kỳ trước, phân bổ 5 kênh và Top 10 SKU' }, 403: { description: 'Chỉ admin được xem' } }
      }
    },
    '/api/orders/analytics/export.csv': {
      get: {
        tags: [T_ORDERS],
        summary: 'Xuất báo cáo thống kê định kỳ định dạng CSV UTF-8 BOM mở chuẩn Excel (chỉ admin)',
        parameters: [
          qParam('period', 'string', 'Mức kỳ báo cáo (week giới hạn tối đa 12 tuần)', { enum: ['week', 'month', 'quarter'], default: 'week' }),
          qParam('channel', 'string', 'Lọc theo kênh bán', { enum: ['all', 'landing_page', 'facebook', 'zalo', 'shopee', 'tiktok'], default: 'all' }),
          qParam('from', 'string', 'Ngày bắt đầu (YYYY-MM-DD)'),
          qParam('to', 'string', 'Ngày kết thúc (YYYY-MM-DD)')
        ],
        responses: { 200: { description: 'Tệp CSV UTF-8 BOM' }, 403: { description: 'Chỉ admin được xuất' } }
      }
    },
    '/api/orders/catalog': {
      get: {
        tags: [T_ORDERS],
        summary: 'Danh mục 290 SKU đọc trực tiếp từ inventory_items PostgreSQL kèm tồn live',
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
          qParam('customer_id', 'integer', 'ID khách hàng')
        ],
        responses: { 200: { description: 'Đơn Silver và ngữ cảnh Redis draft_ctx' } }
      }
    },
    '/api/warehouse/inventory': {
      get: {
        tags: [T_ORDERS],
        summary: 'Danh sách tồn kho thực 290 SKU có tìm kiếm & phân trang server-side (warehouse & admin)',
        parameters: [
          qParam('q', 'string', 'Tìm theo SKU, tên sản phẩm, danh mục, size'),
          qParam('category', 'string', 'Lọc theo danh mục'),
          qParam('stockFilter', 'string', 'Lọc tình trạng tồn kho', { enum: ['all', 'low_or_out', 'low', 'out'], default: 'all' }),
          qParam('page', 'integer', 'Trang hiện tại', { default: 1 }),
          qParam('limit', 'integer', 'Số SKU mỗi trang', { default: 20 })
        ],
        responses: { 200: { description: 'Bảng tồn kho 290 SKU kèm pagination & tổng hợp kho' }, 403: { description: 'Chặn staff' } }
      }
    },
    '/api/warehouse/import': {
      post: {
        tags: [T_ORDERS],
        summary: 'Nhập kho hoặc điều chỉnh tổng nhập & ghi sổ cái stock_movements (warehouse & admin)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffStockImportPayload' } } }
        },
        responses: { 200: { description: 'Cập nhật tổng nhập và ghi sổ cái thành công' }, 403: { description: 'Chặn staff' } }
      }
    },
    '/api/warehouse/movements': {
      get: {
        tags: [T_ORDERS],
        summary: 'Lịch sử sổ cái biến động tồn kho stock_movements có tìm kiếm & phân trang BE (warehouse & admin)',
        parameters: [
          qParam('q', 'string', 'Tìm SKU, sản phẩm, đơn tham chiếu, người thao tác, ngày giờ VN'),
          qParam('sku', 'string', 'Lọc theo mã SKU'),
          qParam('movement_type', 'string', 'Loại biến động', { enum: ['all', 'import', 'adjust', 'sale', 'cancel_restore', 'return_restore'] }),
          qParam('page', 'integer', 'Trang hiện tại', { default: 1 }),
          qParam('limit', 'integer', 'Số bản ghi mỗi trang', { default: 20 })
        ],
        responses: { 200: { description: 'Danh sách lịch sử nhập - xuất - hoàn kho kèm pagination' } }
      }
    },
    '/api/warehouse/fulfillments': {
      get: {
        tags: [T_ORDERS],
        summary: 'Danh sách phiếu soạn & đóng gói kho 5 kênh có tìm kiếm & phân trang BE (warehouse & admin)',
        parameters: [
          qParam('status', 'string', 'Trạng thái kho', { enum: ['all', 'open', 'pending_pick', 'picking', 'packed_ready', 'handed_over'] }),
          qParam('channel', 'string', 'Lọc kênh bán'),
          qParam('q', 'string', 'Tìm mã đơn, khách, SĐT, SKU, vận đơn, ngày giờ VN'),
          qParam('page', 'integer', 'Trang hiện tại', { default: 1 }),
          qParam('limit', 'integer', 'Số phiếu mỗi trang', { default: 10 })
        ],
        responses: { 200: { description: 'Danh sách phiếu đóng gói kèm counts, pagination & kho WH-HN-01' } }
      }
    },
    '/api/warehouse/fulfillments/{orderId}/status': {
      post: {
        tags: [T_ORDERS],
        summary: 'Cập nhật trạng thái phiếu đóng gói kho độc lập khỏi VietShip (warehouse & admin)',
        parameters: [pathIdParam('orderId', 'ID đơn hàng')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffFulfillmentStatusPayload' } } }
        },
        responses: { 200: { description: 'Đã cập nhật phiếu đóng gói' } }
      }
    },
    '/api/promotions': {
      get: {
        tags: [T_ORDERS],
        summary: 'Danh sách chương trình mua nhiều giảm giá & mã voucher',
        responses: { 200: { description: 'Danh sách khuyến mãi' } }
      },
      post: {
        tags: [T_ORDERS],
        summary: 'Tạo mã giảm giá / chương trình khuyến mãi mới (chỉ admin)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffCreatePromotionPayload' } } }
        },
        responses: { 201: { description: 'Đã tạo khuyến mãi mới' }, 403: { description: 'Chỉ admin' } }
      }
    },
    '/api/promotions/{id}': {
      patch: {
        tags: [T_ORDERS],
        summary: 'Cập nhật hoặc bật/tắt mã khuyến mãi (chỉ admin)',
        parameters: [pathIdParam('id', 'ID chương trình khuyến mãi')],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BffUpdatePromotionPayload' } } }
        },
        responses: { 200: { description: 'Đã cập nhật khuyến mãi' }, 403: { description: 'Chỉ admin' } }
      },
      delete: {
        tags: [T_ORDERS],
        summary: 'Xóa mã khuyến mãi chưa từng sử dụng (used_count = 0, chỉ admin)',
        parameters: [pathIdParam('id', 'ID chương trình khuyến mãi')],
        responses: {
          200: { description: 'Đã xóa khuyến mãi' },
          403: { description: 'Chỉ admin' },
          409: { description: 'Mã đã có lượt sử dụng, chỉ cho phép Tạm dừng' }
        }
      }
    },
    '/api/admin/dlq/replay': {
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

# GOMDON HUB – Giao diện Vận hành & BFF API (`ptit-gomdon-web`)

Ứng dụng web vận hành hợp nhất cho hệ thống **Gom đơn Đa nền tảng (GOMDON HUB)**, kết nối trực tiếp với PostgreSQL, Redis và Middleware FastAPI của repository [ptit-gomdon-middleware](https://github.com/vuhuq25133/ptit-gomdon-middleware).

Hệ thống gồm **5 phân hệ chính** (Hộp thư Chat, Đơn hàng, Kho & Đóng gói, Khuyến mãi, Thống kê) và phân quyền theo **3 vai trò** (`admin`, `warehouse`, `staff`).

## Chức năng chính

- **Hộp thư Chat hợp nhất 3 cột (`/inbox`):** Quản lý hội thoại Facebook và Zalo thời gian thực; tự động đọc đơn nháp từ Redis Slot-Filling, tra cứu SKU có tồn kho trực tiếp, áp mã giảm giá và chốt đơn ngay trên khung chat.
- **Quản lý đơn hàng 5 kênh (`/orders`):** Tìm kiếm, lọc và phân trang phía backend theo 5 kênh bán hàng; gom đợt vận chuyển theo khung giờ Cut-off; đẩy hỏa tốc sang VietShip; hủy/hoàn đơn tự động hoàn tồn kho; theo dõi nhật ký đồng bộ.
- **Quản lý kho & Đóng gói (`/warehouse`):** Quản trị tồn kho SKU theo nhóm sản phẩm và biến thể; nhập/xuất/điều chỉnh tồn kho nguyên tử; quản lý phiếu đóng gói 5 kênh, in phiếu giao hàng, bàn giao vận chuyển và xem sổ cái nhập xuất.
- **Khuyến mãi & Voucher (`/promotions`):** Tạo mới, chỉnh sửa, bật/tắt và xóa mã giảm giá (giảm theo phần trăm hoặc số tiền cố định, giới hạn đơn tối thiểu và lượt sử dụng).
- **Thống kê & Báo cáo định kỳ (`/analytics`):** 4 thẻ KPI tổng quan (Doanh thu thuần, Đơn hàng & AOV, Khách & Chat, Gom kiện & VietShip), biểu đồ doanh thu dạng cột/đường theo tuần/tháng/quý, biểu đồ tròn cơ cấu 5 kênh bán hàng, bảng SKU bán chạy và xuất báo cáo CSV (Excel).
- **Xác thực & Bảo mật:** Đăng nhập JWT lưu qua Cookie `HttpOnly; SameSite=Strict`, băm mật khẩu bằng `bcryptjs`, giới hạn số lần đăng nhập sai qua Redis, bảo vệ HTTP header bằng `helmet` và che số điện thoại khách hàng (PII masking) theo vai trò.

## Công nghệ sử dụng

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Radix UI, Lucide React
- **Backend (BFF):** Node.js 20+, Express 5, `pg` (PostgreSQL), `ioredis` (Redis), `jsonwebtoken`, `bcryptjs`, `helmet`, `cookie-parser`, `cors`
- **Hạ tầng kết nối chung:** PostgreSQL 16, Redis 7 và FastAPI Middleware từ `ptit-gomdon-middleware`

## Cấu trúc dự án

```text
ptit-gomdon-web/
├── backend/                       # Express BFF API (:4000) & phục vụ SPA khi build production
│   ├── src/
│   │   ├── config/                # Kết nối PostgreSQL Pool (db.js)
│   │   ├── constants/             # Hằng số trạng thái đơn hàng
│   │   ├── controllers/           # Controller: auth, conversation, message,
│   │   │                          # order (query/mutation/batch/analytics), warehouse, promotion
│   │   ├── docs/                  # Đặc tả OpenAPI (bffOpenApiSpec.js) gộp vào Swagger :8000/docs
│   │   ├── middleware/            # Xác thực JWT Cookie & phân quyền RBAC (authMiddleware.js)
│   │   ├── routes/                # Định tuyến /api/auth, /api/conversations, /api/orders,
│   │   │                          # /api/warehouse, /api/promotions, /api/admin
│   │   ├── services/              # Catalog, Draft Context, Promotion, Phone Sync,
│   │   │                          # Middleware Client, Redis Rate Limit
│   │   ├── utils/                 # Che PII SĐT theo quyền & tiện ích phân trang
│   │   ├── app.js                 # Cấu hình Express, Helmet, CORS & Single-Port SPA
│   │   └── server.js              # Điểm khởi chạy HTTP server (:4000)
│   ├── .env.example               # Mẫu biến môi trường BFF (không chứa khóa thật)
│   └── package.json
├── frontend/                      # React + TypeScript + Vite SPA (:3000)
│   ├── src/
│   │   ├── components/            # UI theo phân hệ: conversation-list, message-thread,
│   │   │                          # order-panel, orders-dashboard, warehouse, promotions, analytics, ui
│   │   ├── data/                  # Nhãn hiển thị & tiện ích danh mục
│   │   ├── layout/                # HubLayout & HubHeader điều hướng phân hệ
│   │   ├── pages/                 # 6 màn hình: Login, Inbox, Orders, Warehouse, Promotions, Analytics
│   │   ├── providers/             # AuthProvider quản lý phiên đăng nhập & RBAC
│   │   ├── utils/                 # Bộ đệm làm mới dữ liệu realtime
│   │   ├── App.tsx                # Router & kiểm soát quyền truy cập từng trang
│   │   └── main.tsx
│   ├── vite.config.ts             # Cấu hình Vite (:3000), proxy /api -> :4000 & /static -> :8000
│   └── package.json
└── package.json                   # Script build & chạy hợp nhất 1 cổng (Single-Port :4000)
```

## Yêu cầu môi trường

1. **Node.js 20 LTS+ (kèm npm):** [nodejs.org](https://nodejs.org/)
2. **Hạ tầng và Middleware đang chạy:** Đã hoàn tất bước dựng Docker Compose (PostgreSQL 16, Redis 7, RabbitMQ 3.13) và FastAPI Gateway (`:8000`) theo hướng dẫn tại [ptit-gomdon-middleware](https://github.com/vuhuq25133/ptit-gomdon-middleware).

## Cài đặt & Chạy dự án

### 1. Clone dự án

Đặt repository này cùng thư mục cha với `ptit-gomdon-middleware`:

```powershell
git clone https://github.com/vuhuq25133/ptit-gomdon-web.git
cd ptit-gomdon-web
```

### 2. Cài đặt thư viện (Backend & Frontend)

```powershell
cd backend
npm install

cd ..\frontend
npm install
```

> Hoặc đứng tại thư mục gốc `ptit-gomdon-web/` chạy một lệnh `npm run build` để tự động cài dependencies cho cả `backend`, `frontend` và đóng gói sẵn bản build tĩnh vào `frontend/dist`.

### 3. Tạo và cấu hình `backend/.env`

Tại thư mục `ptit-gomdon-web\backend`:

```powershell
Copy-Item .env.example .env
```

Mở `backend\.env` và điền các nhóm biến môi trường bắt buộc (hoặc dán lại từ bản `.env` sao lưu của bạn):

1. **Kết nối PostgreSQL & Redis** *(khớp thông số Docker bên `ptit-gomdon-middleware`)*:
   - `PG_HOST=127.0.0.1`, `PG_PORT=5432`, `PG_USER=postgres`, `PG_DATABASE=gomdon_db`
   - `PG_PASSWORD=StrongPassword@2026`
   - `REDIS_HOST=127.0.0.1`, `REDIS_PORT=6379`, `REDIS_PASSWORD=RedisPass@2026`
2. **Kết nối sang Middleware & Kênh nhắn tin:**
   - `MIDDLEWARE_URL=http://127.0.0.1:8000`
   - `INTERNAL_API_KEY`: Bắt buộc **trùng khớp hoàn toàn** với `INTERNAL_API_KEY` trong `ptit-gomdon-middleware/middleware/.env`.
   - `ZALO_BRIDGE_URL=http://127.0.0.1:5000/zalo/send`
   - `FB_PAGE_ACCESS_TOKEN`: Điền token thật nếu cần trả lời khách hàng trực tiếp ra Facebook Messenger.
3. **Khóa `JWT_SECRET` và mật khẩu băm `bcryptjs` cho 3 tài khoản RBAC:**
   Đứng tại thư mục `backend/`, chạy các lệnh sau để tạo `JWT_SECRET` và mã băm mật khẩu cho từng vai trò (`admin`, `warehouse`, `staff`):
   ```powershell
   # 1. Tạo JWT_SECRET ngẫu nhiên (64 ký tự hex)
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

   # 2. Tạo mã băm bcryptjs cho mật khẩu (thay 'MatKhauCuaBan' bằng mật khẩu bạn muốn đặt)
   node -e "console.log(require('bcryptjs').hashSync('MatKhauCuaBan', 10))"
   ```
   Dán các mã hash nhận được vào `ADMIN_PASS_HASH`, `WAREHOUSE_PASS_HASH`, `STAFF_PASS_HASH` trong `backend\.env`.
   > **Lưu ý:** Giữ cặp dấu nháy đơn `'...'` bọc ngoài chuỗi hash (ví dụ `ADMIN_PASS_HASH='$2b$10$...'`) để không bị lỗi diễn giải ký tự `$`.

### 4. Chạy dự án

Đảm bảo hạ tầng Docker (PostgreSQL, Redis, RabbitMQ) và FastAPI Middleware (`:8000`) đã khởi chạy trước.

#### Cách 1: Chế độ phát triển (Development – Hot Reload)

Mở 2 terminal riêng:

- **Terminal 1 – Backend BFF (`http://localhost:4000`):**
  ```powershell
  cd backend
  npm run dev
  ```
- **Terminal 2 – Frontend Vite (`http://localhost:3000`):**
  ```powershell
  cd frontend
  npm run dev
  ```

Truy cập ứng dụng tại **`http://localhost:3000`** (Vite tự động proxy `/api/*` sang `:4000` và ảnh sản phẩm `/static/*` sang `:8000`).

> Trên Windows, nếu đã đặt `ptit-gomdon-web` cạnh `ptit-gomdon-middleware`, bạn có thể bật toàn bộ cả 2 repo bằng 1 lệnh duy nhất từ thư mục middleware:
> `.\bin\start-all.ps1 -NoTunnel -NoZalo`

#### Cách 2: Chế độ đóng gói 1 cổng duy nhất (Production Single-Port `:4000`)

1. Đặt `NODE_ENV=production` trong `backend\.env` (và cập nhật `CORS_ORIGINS=http://localhost:4000` nếu cần).
2. Chạy lệnh tại thư mục gốc `ptit-gomdon-web/`:
   ```powershell
   npm run build
   npm start
   ```
3. Truy cập ứng dụng tại **`http://localhost:4000`** (Express đồng thời phục vụ API `/api/*`, chuyển tiếp ảnh `/static/*` và trả về bản build React từ `frontend/dist`).

## Phân quyền 3 vai trò (RBAC)

| Vai trò | Biến tài khoản trong `.env` | Phân hệ được phép truy cập |
| --- | --- | --- |
| `admin` | `ADMIN_USER` / `ADMIN_PASS_HASH` | Toàn bộ 5 phân hệ (Chat, Đơn hàng, Kho, Khuyến mãi, Thống kê), quản trị voucher & Replay DLQ |
| `warehouse` | `WAREHOUSE_USER` / `WAREHOUSE_PASS_HASH` | Kho & Đóng gói (`/warehouse`), xem/xử lý đơn liên quan vận hành kho (chặn Hộp thư Chat) |
| `staff` | `STAFF_USER` / `STAFF_PASS_HASH` | Hộp thư Chat (`/inbox`), chốt đơn & theo dõi đơn hàng (`/orders`, chặn quản trị Kho & xóa voucher) |

## Xử lý sự cố thường gặp

- **Lỗi `http proxy error ... ECONNREFUSED` khi mở `http://localhost:3000`:** Backend BFF (`:4000`) chưa chạy hoặc bị tắt. Khởi động lại `npm run dev` trong `backend/`.
- **Lỗi `401 Unauthorized` khi BFF gọi sang Middleware (chốt đơn, hủy đơn, gom đợt):** Kiểm tra `INTERNAL_API_KEY` ở `backend/.env` đã khớp hoàn toàn với `ptit-gomdon-middleware/middleware/.env` chưa.
- **Lỗi `429 Too Many Requests` khi đăng nhập:** Vượt quá số lần thử sai cho phép (`LOGIN_RATE_LIMIT_MAX` trên Redis); đợi hết cửa sổ thời gian (`LOGIN_RATE_LIMIT_WINDOW_SECONDS`) hoặc kiểm tra lại hash `bcryptjs` trong `backend/.env`.
- **Ảnh sản phẩm không hiển thị ở Kho/Chat:** Đảm bảo FastAPI Middleware (`:8000`) đang chạy để phục vụ thư mục ảnh tĩnh `/static/assets/products/`.

## License

Dự án đồ án tốt nghiệp PTIT – phục vụ mục đích học tập và nghiên cứu.

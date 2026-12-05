# Đây là NOTE.md chứa toàn bộ ngữ cảnh dự án Ly Ly 6 của tôi.

# # Tiếp tục công việc từ đúng nhiệm vụ còn dang dở gần nhất. Không làm lại những việc đã hoàn thành, không hỏi lại thông tin đã có và chưa tự ý thực hiện migration, db push hoặc deploy.

# Trước tiên, hãy xác nhận bạn đã hiểu trạng thái dự án và cho biết nhiệm vụ tiếp theo cần thực hiện.
# NOTE.md – TÀI LIỆU BÀN GIAO NGỮ CẢNH DỰ ÁN LY LY 6

> Tài liệu này tổng hợp toàn bộ trạng thái thực tế của dự án **Ly Ly 6** tính đến ngày **04/12/2026** để AI ở cuộc trò chuyện mới có thể tiếp tục công việc ngay mà không cần hỏi lại.

---

## A. THÔNG TIN TỔNG QUAN
- **Tên dự án**: Ly Ly 6 (Laundry Management System).
- **Mục đích**: Hệ thống quản lý cửa hàng giặt sấy gồm 2 khu vực dùng chung 1 Backend & 1 Database:
  1. **Website Khách hàng**: Xem bảng giá động, đăng ký/đăng nhập, đặt lịch giặt sấy online, theo dõi trạng thái đơn hàng.
  2. **Trang Quản trị**: Dashboard tổng quan, tạo đơn tại quầy (`WALK_IN`), quy trình giặt sấy & giao trả đồ, quản lý khách hàng, thanh toán/hoàn tiền, giao nhận, báo cáo doanh thu/tài chính.
- **Địa chỉ cửa hàng**: Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ, Việt Nam.
- **Ngôn ngữ / Tiền tệ / Múi giờ**: Tiếng Việt / VNĐ / `Asia/Ho_Chi_Minh`.
- **Công nghệ**: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Prisma ORM, Neon PostgreSQL, Vercel (dự kiến).
- **Đường dẫn thư mục dự án**: `d:\Projects\LyLy6`

---

## B. CẤU HÌNH MÔI TRƯỜNG & PACKAGES (Xác minh thực tế từ `package.json` & CLI)
- **Node.js**: `v24.18.0`
- **npm**: `11.16.0`
- **Next.js**: `16.5.0` (App Router, Turbopack, Cache Components enabled)
- **React / React DOM**: `19.3.1`
- **TypeScript**: `^5`
- **Tailwind CSS**: `4.3.3` (`@tailwindcss/turbopack`: `4.3.3`)
- **shadcn/ui**: `^4.24.0` (dùng `@base-ui/react`: `^1.9.0`, `lucide-react`: `^1.87.0`)
- **Prisma & Database**: `prisma`: `^7.10.1`, `@prisma/client`: `^7.10.1`, `@prisma/adapter-pg`: `^7.10.1`, `pg`: `^8.23.1`, `@types/pg`: `^8.23.1`
- **PostgreSQL (Neon)**: `PostgreSQL 18.7`
- **Auth & Validation**: `argon2`: `^0.45.2`, `jose`: `^6.2.19`, `zod`: `^4.6.7`, `tsx`: `^4.23.15`

---

## C. CẤU TRÚC THƯ MỤC CHÍNH
- `prisma/`: `schema.prisma` (20 Model, 12 Enum), `seed.ts` (seed idempotent), `migrations/20261203141559_init_lyly6/`.
- `prisma.config.ts`: Cấu hình Prisma 7 đọc `.env.local`, ưu tiên `DIRECT_URL` cho migration, khai báo `migrations.seed`.
- `src/app/`:
  - `(customer)/`: `dang-nhap/`, `dang-ky/`, `dat-lich/`, `don-hang/`
  - `(admin)/admin/`: `page.tsx` (Dashboard), `orders/`, `orders/[id]/`, `orders/workflow/`, `customers/`, `services/`, `payments/`, `deliveries/`, `reports/`, `settings/`
  - `api/`: `auth/{login,logout,register,me}`, `public/services`, `customer/orders`, `admin/{customers,orders,orders/[id],orders/[id]/status,payments,reports/summary,services,deliveries}`, `health/`
  - `page.tsx`: Trang chủ (đọc session Server & bảng giá động từ Neon).
- `src/components/`: `admin/{AdminShell,OrderPaymentSection}.tsx`, `customer/CustomerHeaderActions.tsx`, `ui/button.tsx`.
- `src/lib/`: `db/prisma.ts`, `auth/{session,rbac}.ts`, `validations/{auth,business}.ts`, `format.ts`, `pricing.ts`.
- `src/proxy.ts`: Bảo vệ route `/admin/:path*`, `/dat-lich/:path*`, `/don-hang/:path*` (chuẩn Next.js 16.5 thay cho `middleware.ts`).

---

## D. THIẾT KẾ HỆ THỐNG & QUY TẮC NGHIỆP VỤ
- **Kiến trúc**: Modular Monolith trên Next.js App Router.
- **Xác thực**: SĐT + Mật khẩu (Argon2id), JWT HS256 (`jose`) lưu trong cookie `lyly6_session` (`HttpOnly`, `Secure` khi production, `SameSite=Lax`).
- **Phân quyền (RBAC)**: 5 vai trò (`ADMIN`, `MANAGER`, `STAFF`, `SHIPPER`, `CUSTOMER`) và 17 `Permission` trong DB; kiểm tra ở Server qua `requireAuth()`, `requireRole()`, `requirePermission()`, `assertCustomerOwnsOrder()` (chống IDOR).
- **Quy tắc nghiệp vụ cốt lõi (`BUSINESS_RULES.md`)**:
  - `BR-01`: `CustomerProfile.phone` là duy nhất; khách vãng lai đăng ký web sẽ liên kết `userId` mà không ghi đè dữ liệu cũ.
  - `BR-07`: `OrderItem` lưu snapshot `serviceName`, `unit`, `unitPrice`, `minWeight`, `roundingRule`, `surcharge`.
  - `BR-08`: Mọi thay đổi trạng thái đơn ghi `OrderStatusHistory`.
  - `BR-09` & `BR-10`: Tách biệt trạng thái giao hàng (`COMPLETED`) và thanh toán (`UNPAID`, `PARTIAL`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`). Hỗ trợ thanh toán nhiều lần, một phần và hoàn tiền (`REFUND` liên kết `parentTransactionId`).
  - `BR-12`: Giao dịch tài chính bất biến (append-only, không xóa).
  - `BR-13`: Báo cáo tách biệt Doanh thu ghi nhận, Tiền thực thu (dòng tiền), Hoàn tiền, Công nợ, Chi phí và Lợi nhuận ước tính.
  - `BR-15` & `BR-16`: Địa chỉ bản đồ lưu snapshot vào `OrderAddress`; loại bỏ hoàn toàn "Thời gian mong muốn" (`scheduledAt`); cửa hàng chủ động gọi điện (`tel:`) khi lấy/giao hàng.

---

## E. CƠ SỞ DỮ LIỆU (`prisma/schema.prisma`)
- **20 Model**: `Branch`, `Role`, `Permission`, `RolePermission`, `User`, `PasswordResetToken`, `CustomerProfile`, `Service`, `Order`, `OrderItem`, `OrderStatusHistory`, `PaymentTransaction`, `Expense`, `CashShift`, `CashAdjustment`, `DeliveryTask`, `DeliveryTaskHistory`, `Notification`, `AuditLog`, `OrderAddress`.
- **12 Enum**: `OrderType`, `DeliveryType`, `OrderStatus`, `PaymentStatus`, `PaymentMethod`, `TransactionType`, `ExpenseCategory`, `DeliveryTaskType`, `DeliveryTaskStatus`, `RoundingRule`, `NotificationType`, `AddressLocationSource`.
- **Cập nhật mới nhất trên `prisma/schema.prisma` (CHƯA chạy migration lên Neon)**:
  - Đã thêm model `OrderAddress` và enum `AddressLocationSource`.
  - Đã xóa `scheduledAt` khỏi `Order` và `DeliveryTask`.
- **Tình trạng Prisma Client**: Đã generate (`v7.10.1`), `npx prisma validate` pass.

---

## F. NEON POSTGRESQL
- **Trạng thái**: Đã tạo Neon Project, đã có database `neondb` (PostgreSQL 18.7) và đã chạy migration đầu tiên `20261203141559_init_lyly6` + seed dữ liệu (`LL6-CT01`, 5 Roles, 17 Permissions, tài khoản `ADMIN`, 2 dịch vụ `isActive: true` và 1 dịch vụ `isActive: false`).
- **Biến môi trường trong `.env.local`** (KHÔNG ghi giá trị thật vào đây):
  - `DATABASE_URL`: Pooled connection string cho runtime (`PrismaPg` + `pg.Pool` trong `src/lib/db/prisma.ts`, tự động chuẩn hóa `sslmode=verify-full` để hết cảnh báo SSL).
  - `DIRECT_URL`: Direct connection string dùng cho `prisma.config.ts` khi chạy migration.
  - `AUTH_SECRET`: Khóa bí mật ký JWT session.
  - `BOOTSTRAP_ADMIN_PHONE`, `BOOTSTRAP_ADMIN_PASSWORD`: Dùng cho `prisma/seed.ts`.
- **Lưu ý Migration**: Thay đổi mới nhất (`OrderAddress` + xóa `scheduledAt`) **chưa** được migrate lên Neon.

---

## G. CÁC CÔNG VIỆC ĐÃ HOÀN THÀNH
- **Giai đoạn 1**: Hoàn thành toàn bộ 14 tài liệu phân tích & thiết kế (`PROJECT_CONTEXT.md`, `REQUIREMENTS.md`, `BUSINESS_RULES.md`, `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `DATABASE_ERD.md`, `API_SPECIFICATION.md`, `RBAC.md`, `UI_UX_SPECIFICATION.md`, `SECURITY.md`, `TASK_LOG.md`, `DECISIONS.md`, `PHASE_1_REPORT.md`, `GEMINI.md`).
- **Giai đoạn 2**:
  - Khởi tạo Next.js 16.5, Tailwind v4, shadcn/ui, Prisma 7.10.1.
  - Kết nối Neon, chạy migration `init_lyly6` và seed dữ liệu + Admin.
  - Xây dựng Auth & RBAC (`/dang-nhap`, `/dang-ky`, `/api/auth/*`, `src/proxy.ts`).
  - Xây dựng Admin Dashboard (`/admin/*`), Khách hàng (`/admin/customers`), Đơn hàng tại quầy nhiều dịch vụ (`/admin/orders`), Quy trình giặt sấy & giao trả đồ (`/admin/orders/workflow`, `/admin/deliveries`), Thanh toán & Hoàn tiền (`/admin/payments`, `/admin/orders/[id]`), Báo cáo tài chính (`/admin/reports`).
  - Cải tiến UX/UI Website Khách hàng: Header theo session Server, bỏ khối lượng ước tính, Selectable Cards cho 2 dịch vụ & hình thức giao nhận.
  - Tạo `PHASE_2_TEST_REPORT.md`, `UAT_CHECKLIST.md`, `UX_IMPROVEMENT_REPORT.md`.

---

## H. CÔNG VIỆC ĐANG THỰC HIỆN
**CHỌN ĐỊA CHỈ GIAO NHẬN TẠI NHÀ BẰNG BẢN ĐỒ (MapLibre GL JS + Goong) & QUY TRÌNH GỌI ĐIỆN CHỦ ĐỘNG**
- **Trạng thái**: Đã hoàn thành phân tích, cập nhật toàn bộ tài liệu thiết kế, cập nhật `prisma/schema.prisma` (thêm `OrderAddress`, bỏ `scheduledAt`), và bỏ `scheduledAt` khỏi `/dat-lich` + `POST /api/customer/orders`.
- **Chưa triển khai**: Chưa cài SDK `maplibre-gl`, chưa tạo API `/api/maps/geocode` & `/api/maps/reverse`, chưa tạo `/api/customer/orders/[id]/addresses`, chưa làm UI bản đồ trên `/dat-lich`, chưa làm nút *"Gọi khách lấy hàng"* / *"Gọi khách giao hàng"* (`tel:`) trên `/admin/orders/[id]`, và chưa chạy migration `OrderAddress` lên Neon.

---

## I. CÁC QUYẾT ĐỊNH ĐÃ THỐNG NHẤT
- **Bảng giá chính thức (chỉ giữ 2 dịch vụ)**:
  - `Giặt sấy khô`: `7.000 VNĐ/kg`
  - `Tẩy quần hoặc áo`: `20.000 VNĐ/cái`
  - (`Giặt không sấy khô` 6.000đ/kg đã chuyển `isActive = false`, không xóa).
- **Đăng nhập khách hàng**: SĐT + Mật khẩu (không bắt buộc SMS OTP ở phiên bản đầu).
- **Bản đồ**: **MapLibre GL JS + Goong** (chỉ dùng hạn mức miễn phí, không tự động nâng cấp/nạp tiền, fallback nhập thủ công khi hết hạn mức).
- **Lấy/Giao hàng**: Bỏ hoàn toàn thời gian mong muốn; cửa hàng chủ động gọi điện cho khách.

---

## J. NHỮNG THÔNG TIN CÒN THIẾU (`CHỜ XÁC NHẬN`)
- Số điện thoại liên hệ chính thức của cửa hàng, Email, Zalo/Facebook.
- Giờ hoạt động của cửa hàng.
- Chính sách & biểu phí giao nhận tận nhà.
- Chính sách đền bù/bảo quản đồ hiển thị trên website.
- Goong API Keys (`NEXT_PUBLIC_GOONG_MAPTILES_KEY` và `GOONG_REST_API_KEY`) khi bắt đầu triển khai bản đồ.

---

## K. DANH SÁCH CÔNG VIỆC TIẾP THEO
1. **Chờ Chủ cửa hàng phê duyệt**: Cho phép chạy Prisma migration mới (`OrderAddress` + xóa `scheduledAt`) lên Neon và `npx prisma generate`.
2. **Triển khai Backend Bản đồ & Địa chỉ**: Tạo `/api/maps/geocode`, `/api/maps/reverse` (có giới hạn hạn mức miễn phí) và `/api/customer/orders/[id]/addresses`.
3. **Triển khai UI Bản đồ trên `/dat-lich`**: Tích hợp MapLibre GL JS + Goong (chọn riêng `PICKUP` và `DELIVERY`, kéo ghim, GPS tùy chọn, checkbox dùng chung, fallback nhập thủ công).
4. **Cập nhật UI Quản trị**: Thêm nút *"Gọi khách lấy hàng"* / *"Gọi khách giao hàng"* (`tel:`) và hiển thị bản đồ/tọa độ trên `/admin/orders/[id]`.
5. **Kiểm thử UAT thực tế & Triển khai Vercel** (khi được phê duyệt).

---

## L. QUY TẮC LÀM VIỆC DÀNH CHO AI Ở CUỘC TRÒ CHUYỆN MỚI
1. Trước khi làm bất cứ việc gì phải đọc `NOTE.md`.
2. Đọc thêm các file liên quan khi cần, không quét lại toàn bộ dự án nếu không cần thiết.
3. Không hỏi lại thông tin đã có trong `NOTE.md`.
4. Không tự ý thay đổi công nghệ đã thống nhất.
5. Không tự ý xóa hoặc ghi đè dữ liệu.
6. Không tự ý chạy migration, `db push` hoặc deploy Vercel khi chưa được phép.
7. Không đưa bí mật (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, Goong API keys) vào mã nguồn hoặc log.
8. Tiết kiệm hạn mức AI; mỗi lần chỉ thực hiện một nhiệm vụ rõ ràng.
9. Sau mỗi nhiệm vụ phải cập nhật `TASK_LOG.md` và `DECISIONS.md` (nếu có quyết định mới).
10. Ưu tiên hướng dẫn và giao diện bằng tiếng Việt.
11. Không báo cáo hoàn thành nếu chưa thực sự kiểm tra (`prisma validate`, `tsc --noEmit`, `npm run build`).

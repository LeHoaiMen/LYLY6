# RELEASE_CHECKLIST.md – Ly Ly 6 phát hành v1

Trạng thái: **chuẩn bị release, CHƯA deploy**. Tài liệu lập bằng cách đối chiếu code hiện tại tại `D:\Projects\LyLy6`, không giả định.

---

## 1. Điều kiện đã đạt

| Hạng mục | Bằng chứng / kiểm tra |
|-----------|-----------------------|
| Build & type | `npx prisma validate`, `npx tsc --noEmit`, `npx eslint src` đều đạt; `npm run build` thành công 38 route. |
| Security tests | `npm run test:security` 31/31 đạt, gồm test `/tai-khoan` theo role, chặn CUSTOMER khỏi Admin, staff về đúng trang, `next` scoped. |
| Đăng nhập/đăng xuất | Cổng `/dang-nhap` hợp nhất; CUSTOMER → `/`, ADMIN/MANAGER → `/admin`, STAFF → `/admin/orders`, SHIPPER → `/admin/deliveries`; logout xóa cookie. |
| RBAC | `/tai-khoan`, `/dat-lich`, `/don-hang` chỉ CUSTOMER; `/admin/*` chỉ role nhân viên/quản trị; API dùng `requireRole`/`requirePermission` từ server. |
| Chống IDOR | API đơn khách lấy `customerProfileId` từ session và lọc `where: { id, customerId }`; danh sách lọc theo `customerId`. |
| Đặt lịch `DROP_OFF` | UI và API tạo đơn mang đồ đến cửa hàng hoạt động; không cần địa chỉ giao nhận. |
| Theo dõi đơn | Danh sách/chi tiết đơn có trạng thái tiếng Việt, timeline từ `processing.history`, lịch sử trạng thái, thanh toán, giao nhận. |
| Nghiệp vụ Admin | Tạo đơn tại quầy, cân đo/tính tiền, cập nhật giặt sấy, thu tiền/hoàn tiền, giao nhận vẫn giữ logic cũ. |
| Giao diện | Mobile-first, màu `#2563EB` / `#DBEAFE` / `#F8FAFC` / `#F59E0B`, giữ logo, BottomNavigation 4 mục chỉ trong khu vực khách hàng, có safe-area và spacer. |
| Bảo mật dữ liệu | Không tìm thấy secret/connection string/API key thật trong source; `.env*` nằm trong `.gitignore` (trừ `.env.example`); `console.log` chỉ trong script seed, không in secret. |
| Schema | `prisma/schema.prisma` hợp lệ; không migration mới được tạo/chạy trong đợt này. |

---

## 2. Điều kiện CHƯA đạt / tạm khóa

| Hạng mục | Trạng thái | Ghi chú |
|-----------|-----------|---------|
| Xác nhận vị trí backend | **Chưa triển khai** | Thiết kế token + nonce bền vững đã báo cáo, chờ phê duyệt migration. Không tin boolean/địa chỉ từ frontend. |
| Nhận và giao tận nhà `PICKUP_DELIVERY` | **Chờ migration** | Code/API xác nhận vị trí đã sẵn sàng; cần áp dụng `20261206000000_location_confirmation_nonce` trước khi dùng Production. |
| Chỉnh sửa hồ sơ khách hàng | **Chưa có API** | Trang tài khoản chỉ hiển thị thông tin; dùng liên hệ cửa hàng nếu cần đổi. |
| Đổi mật khẩu khách hàng | **Chưa có API** | Chỉ có đổi mật khẩu bắt buộc cho tài khoản Admin/Staff. |
| Quên/đặt lại mật khẩu | **Chưa có route/API/UI** | Model `PasswordResetToken` có trong schema nhưng chưa dùng. |
| Thu hồi session mọi thiết bị | **Chưa có** | Chưa có `sessionVersion`; logout chỉ xóa cookie thiết bị hiện tại. |
| Thông báo trong website | **Chưa có** | Model `Notification` có trong schema nhưng chưa có API/UI; chưa gắn vào luồng trạng thái. |
| PWA | **Chưa có** | Không có manifest/service worker; không cache dữ liệu cá nhân. |
| Địa chỉ yêu thích, đặt lại đơn, gợi ý dịch vụ | **Chưa có** | Theo kế hoạch, chưa triển khai ở release v1. |
| Migration pending | **Cần xác nhận môi trường đích** | Các migration repo: `20261203141559_init_lyly6`, `20261204014400_admin_customer_auth_split`, `20261204020000_order_address_location`, `20261204023000_walkin_and_order_processing`. Phải kiểm tra trạng thái bằng `prisma migrate status` trước deploy; không tự chạy migration. |
| Kiểm thử thiết bị thật | **Chưa** | Mới kiểm tra build/source; chưa smoke test trên iPhone/Android thật. |

---

## 3. Biến môi trường cần cấu hình trên Vercel Production

Không đọc/ghi giá trị thật; chỉ tên và mục đích. Lấy giá trị từ Neon Console / AUTH_SECRET do chủ dự án cung cấp.

| Biến | Bắt buộc | Mục đích | Ghi chú |
|------|----------|----------|---------|
| `DATABASE_URL` | Có | Runtime Prisma + `@prisma/adapter-pg` | Dùng connection string **pooled** (host có `-pooler`). Code tự đổi `sslmode` thành `verify-full`. |
| `AUTH_SECRET` | Có | Ký/xác minh JWT session | Chuỗi ngẫu nhiên mạnh, tối thiểu 16 ký tự. Không đượccommit. |
| `DIRECT_URL` | Nên có | Prisma Migrate / seed (`prisma.config.ts`) | Dùng connection string direct. Runtime Next.js không đọc trực tiếp. |
| `BOOTSTRAP_ADMIN_PASSWORD` | Chỉ khi chạy seed Admin | `prisma/seed-admin.ts` | Không cần cho runtime thông thường. Không đặt mật khẩu mặc định trên production. |
| `NODE_ENV` | Không khai báo | Vercel tự đặt | Production = `production`. |
| `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME` | Không | Chỉ có trong `.env.example` | Hiện không được code đọc. |
| `GOONG_REST_API_KEY`, `NEXT_PUBLIC_GOONG_MAPTILES_KEY` | Không | Tài liệu cũ | Code dùng OSM, không có route `/api/maps/*`. |

Cách kiểm tra an toàn: Vercel Dashboard → Project `lyly-6` → Settings → Environment Variables → xem tên biến và môi trường áp dụng; **không mở/hiện giá trị**. Kiểm tra Vercel Deployment logs xem có lỗi `AUTH_SECRET chưa được cấu hình` hoặc lỗi kết nối database hay không.

---

## 4. Các bước deploy thủ công (do người dùng thực hiện)

1. Xác nhận môi trường đích: `npx prisma migrate status` (read-only) để biết migration nào đã áp dụng. **Không** tự chạy migration nếu chưa được duyệt.
2. Đảm bảo Vercel Production có `DATABASE_URL`, `AUTH_SECRET`, `DIRECT_URL` như mục 3.
3. Commit các file đã duyệt (xem danh sách phân nhóm ở báo cáo cuối). **Không commit `.env.local`**.
4. Push lên repository được cấu hình trong Vercel (`LeHoaiMen/LYLY6` theo `VERCEL_ENV_SETUP.md`).
5. Trên Vercel: Deploy/Redeploy từ commit đã duyệt. Không dùng "Deploy" từ working tree chưa commit.
6. Sau deploy, chạy smoke test mục 5 trên Production URL.

---

## 5. Smoke test sau deploy

1. `GET /api/health` → 200, `status: "ok"`.
2. `GET /api/public/services` → 200, có danh sách dịch vụ `isActive`.
3. Trang chủ `/` → 200, logo Ly Ly 6, nút "Đặt lịch ngay", "Theo dõi đơn hàng", dịch vụ từ DB, nút Gọi/Zalo.
4. Đăng nhập bằng tài khoản CUSTOMER thật → chuyển về `/`; kiểm tra cookie `lyly6_session` HttpOnly/Secure/SameSite=Lax.
5. Vào `/tai-khoan` → thấy thông tin cá nhân; đăng xuất → vào lại `/tai-khoan` bị chuyển về `/dang-nhap`.
6. Đặt lịch: chọn dịch vụ, chọn "Mang đồ đến cửa hàng" → gửi thành công → chuyển `/don-hang`. Xác nhận nút "Nhận và giao tận nhà" bị disabled và gọi API trực tiếp với `PICKUP_DELIVERY` bị từ chối.
7. `/don-hang` → danh sách chỉ đơn của tài khoản; thử sửa ID đơn trên URL chi tiết → không thấy đơn người khác (404/đỏng).
8. Tài khoản CUSTOMER truy cập `/admin` → bị chuyển về `/`.
9. Tài khoản ADMIN/MANAGER/STAFF/SHIPPER đăng nhập → vào đúng trang tương ứng; CUSTOMER không có menu Admin (BottomNavigation chỉ ở client area).
10. Admin: tạo đơn tại quầy, cân đo, đổi trạng thái giặt sấy, thu tiền, hoàn tiền, giao nhận → kiểm tra lịch sử trạng thái/công nợ.
11. Kiểm tra mobile 360–390px: BottomNavigation không che nội dung, safe-area trên iPhone, không tràn ngang, chữ tiếng Việt có dấu, không lộ enum.
12. Kiểm tra console trình duyệt không có lỗi hydration/import.

---

## 6. Rủi ro còn tồn tại

- **Cross-region**: Vercel `iad1` và Neon `ap-southeast-1` có độ trễ; chưa đổi hạ tầng vì cần phê duyệt. Hiệu năng mobile chưa đo lại sau tối ưu.
- **Bundle/ảnh**: chunk JS lớn nhất ~1.08 MB, ảnh hero 1.25 MB nguồn; đã dùng `next/image` nhưng chưa tối ưu sâu.
- **Migration DB**: nếu môi trường Production chưa áp dụng `order_address_location` / `walkin_and_order_processing`, code truy vấn model mới có thể lỗi P2021. Phải kiểm tra `migrate status` trước deploy.
- **Session**: chưa thu hồi đa thiết bị; rủi ro nếu mật khẩu lộ. Không tuyên bố tính năng này.
- **Chưa có thông báo/PWA**: khách không được nhắc tự động khi trạng thái đổi.
- **Working tree chưa commit**: nếu deploy từ Git, các thay đổi hiện tại sẽ không lên production. Cần commit sau phê duyệt.

---

## 7. Chức năng đang tạm khóa

- Nhận và giao tận nhà (`PICKUP_DELIVERY`) — chỉ dùng Production sau khi migration nonce được phê duyệt và áp dụng; backend xác thực vị trí đã có trong source.
- Chỉnh sửa hồ sơ, đổi mật khẩu, quên mật khẩu khách hàng.
- Thông báo trong website, PWA, địa chỉ yêu thích, đặt lại đơn, gợi ý dịch vụ thường dùng.
- Thu hồi session mọi thiết bị (`sessionVersion`).

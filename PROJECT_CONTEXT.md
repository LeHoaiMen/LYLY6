# PROJECT_CONTEXT.md – BỐI CẢNH DỰ ÁN LY LY 6

## 1. Thông tin chung
- **Tên dự án**: Ly Ly 6
- **Loại hình kinh doanh**: Cửa hàng dịch vụ giặt, sấy, giặt sấy quần áo.
- **Địa chỉ**: Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ, Việt Nam.
- **Ngôn ngữ hệ thống**: Tiếng Việt.
- **Đơn vị tiền tệ**: VNĐ.
- **Múi giờ**: `Asia/Ho_Chi_Minh` (UTC+7).

## 2. Thông tin vận hành (Cần bổ sung)
- **Số điện thoại liên hệ**: `0943099382` (theo `src/lib/store-contact.ts`, dùng cho tel/Zalo)
- **Email / Kênh liên hệ khác (Zalo/Facebook)**: Zalo `https://zalo.me/0943099382`; email chưa cấu hình.
- **Giờ hoạt động**: `CHỜ XÁC NHẬN`
- **Thông tin tài khoản ngân hàng (VietQR / Chuyển khoản)**: `CHỜ XÁC NHẬN` (Chỉ cấu hình qua biến môi trường hoặc trang quản trị bảo mật, không đưa vào mã nguồn công khai).
- **Phạm vi và phí giao nhận tận nhà**: `CHỜ XÁC NHẬN`

## 3. Ngăn xếp công nghệ (Tech Stack)
- **Frontend & Backend**: Next.js (App Router), TypeScript.
- **Giao diện (UI)**: Tailwind CSS, shadcn/ui.
- **Cơ sở dữ liệu**: PostgreSQL trên Neon.
- **ORM**: Prisma.
- **Bản đồ & Geocoding**: MapLibre GL JS với tile OpenStreetMap (`src/lib/map-config.ts`). Hiện **không** có Goong API key, không có route `/api/maps/*` và chưa có reverse geocoding.
- **Triển khai (Hosting)**: Vercel.

## 4. Định hướng mở rộng
- Hệ thống được thiết kế ngay từ đầu với mô hình hỗ trợ **nhiều chi nhánh (Multi-branch)** thông qua thực thể `Branch` (`branchId` gắn với đơn hàng, nhân viên, sổ quỹ, chi phí) để dễ dàng mở rộng từ cửa hàng Ly Ly 6 sang các chi nhánh khác trong tương lai mà không phải đập đi xây lại cơ sở dữ liệu.
- Tách biệt rõ hai khu vực giao diện: **Website Khách hàng** và **Trang Quản trị**, dùng chung một Backend API và một Cơ sở dữ liệu duy nhất.

## 5. Trạng thái phát hành v1 (đối chiếu code)
- CUSTOMER sau đăng nhập về `/`; `/tai-khoan` chỉ dành cho CUSTOMER; role nhân viên/quản trị về trang tương ứng.
- Đặt lịch online hỗ trợ `DROP_OFF`; `PICKUP_DELIVERY` đã có luồng xác nhận vị trí phía server nhưng chờ migration bảng nonce trước khi dùng Production. Không tự áp dụng bán kính giao nhận khi chưa có quy định.
- Chưa có API chỉnh sửa hồ sơ, đổi mật khẩu hoặc quên mật khẩu cho khách hàng. Chưa có thông báo, PWA, địa chỉ yêu thích, đặt lại đơn.
- Biến môi trường Production: `DATABASE_URL`, `AUTH_SECRET` (bắt buộc); `DIRECT_URL` (migrate/seed). Không cần API key bản đồ. Xem `RELEASE_CHECKLIST.md`.

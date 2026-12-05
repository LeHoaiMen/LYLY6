# PROJECT_CONTEXT.md – BỐI CẢNH DỰ ÁN LY LY 6

## 1. Thông tin chung
- **Tên dự án**: Ly Ly 6
- **Loại hình kinh doanh**: Cửa hàng dịch vụ giặt, sấy, giặt sấy quần áo.
- **Địa chỉ**: Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ, Việt Nam.
- **Ngôn ngữ hệ thống**: Tiếng Việt.
- **Đơn vị tiền tệ**: VNĐ.
- **Múi giờ**: `Asia/Ho_Chi_Minh` (UTC+7).

## 2. Thông tin vận hành (Cần bổ sung)
- **Số điện thoại liên hệ**: `CHỜ XÁC NHẬN`
- **Email / Kênh liên hệ khác (Zalo/Facebook)**: `CHỜ XÁC NHẬN`
- **Giờ hoạt động**: `CHỜ XÁC NHẬN`
- **Thông tin tài khoản ngân hàng (VietQR / Chuyển khoản)**: `CHỜ XÁC NHẬN` (Chỉ cấu hình qua biến môi trường hoặc trang quản trị bảo mật, không đưa vào mã nguồn công khai).
- **Phạm vi và phí giao nhận tận nhà**: `CHỜ XÁC NHẬN`

## 3. Ngăn xếp công nghệ (Tech Stack)
- **Frontend & Backend**: Next.js (App Router), TypeScript.
- **Giao diện (UI)**: Tailwind CSS, shadcn/ui.
- **Cơ sở dữ liệu**: PostgreSQL trên Neon.
- **ORM**: Prisma.
- **Bản đồ & Geocoding**: MapLibre GL JS kết hợp Goong (chỉ sử dụng hạn mức miễn phí, không tự động nâng cấp/nạp tiền; kiểm tra điều kiện trên tài khoản Goong trước khi triển khai).
- **Triển khai (Hosting)**: Vercel.

## 4. Định hướng mở rộng
- Hệ thống được thiết kế ngay từ đầu với mô hình hỗ trợ **nhiều chi nhánh (Multi-branch)** thông qua thực thể `Branch` (`branchId` gắn với đơn hàng, nhân viên, sổ quỹ, chi phí) để dễ dàng mở rộng từ cửa hàng Ly Ly 6 sang các chi nhánh khác trong tương lai mà không phải đập đi xây lại cơ sở dữ liệu.
- Tách biệt rõ hai khu vực giao diện: **Website Khách hàng** và **Trang Quản trị**, dùng chung một Backend API và một Cơ sở dữ liệu duy nhất.

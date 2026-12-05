# UX_IMPROVEMENT_REPORT.md – BÁO CÁO CẢI TIẾN UX/UI WEBSITE KHÁCH HÀNG

## 1. Các chức năng đã sửa & cải tiến
1. **Trạng thái đăng nhập trên Header (`/` & `CustomerHeaderActions`)**:
   - Đọc session từ Server (`getCurrentUser()`).
   - Chưa đăng nhập: Hiển thị nút **Đăng nhập**, **Đăng ký**; nút **Đặt lịch ngay** chuyển tới `/dang-nhap`.
   - Đã đăng nhập: Ẩn hoàn toàn nút Đăng nhập/Đăng ký, hiển thị tên khách hàng + nút **Đăng xuất** (`POST /api/auth/logout` + `router.refresh()`), nút **Đặt lịch ngay** chuyển tới `/dat-lich`.
2. **Chỉ giữ lại 2 dịch vụ chính thức**:
   - Giữ `Giặt sấy khô` (7.000 VNĐ/kg) và `Tẩy quần hoặc áo` (20.000 VNĐ/cái).
   - Chuyển `Giặt không sấy khô` sang `isActive = false` trong Neon PostgreSQL (không xóa bản ghi cũ).
   - `POST /api/customer/orders` chỉ chấp nhận dịch vụ `isActive = true`.
3. **Bỏ khối lượng ước tính & Cải tiến form Đặt lịch (`/dat-lich`)**:
   - Xóa hoàn toàn trường nhập khối lượng ước tính; khách hàng không cần biết trước cân nặng.
   - Thay dropdown chọn dịch vụ bằng **Selectable Cards** (cho phép chọn 1 hoặc cả 2 dịch vụ, lấy động từ DB).
   - Thay dropdown hình thức giao nhận bằng **2 Selectable Cards** (*Tự mang đồ đến cửa hàng* và *Giao nhận tận nhà*); chỉ hiển thị ô nhập địa chỉ khi chọn *Giao nhận tận nhà*.

## 2. Danh sách file đã tạo & sửa
- [prisma/seed.ts](file:///d:/Projects/LyLy6/prisma/seed.ts)
- [src/components/customer/CustomerHeaderActions.tsx](file:///d:/Projects/LyLy6/src/components/customer/CustomerHeaderActions.tsx) (mới)
- [src/app/page.tsx](file:///d:/Projects/LyLy6/src/app/page.tsx)
- [src/app/api/customer/orders/route.ts](file:///d:/Projects/LyLy6/src/app/api/customer/orders/route.ts)
- [src/app/(customer)/dat-lich/page.tsx](file:///d:/Projects/LyLy6/src/app/(customer)/dat-lich/page.tsx)
- [TASK_LOG.md](file:///d:/Projects/LyLy6/TASK_LOG.md)

## 3. Thay đổi Database
- **Không sửa `prisma/schema.prisma`** và **không chạy migration** (vì `OrderItem.estimatedWeight` và `actualWeight` đã hỗ trợ `null`).
- Chỉ cập nhật dữ liệu `Service.isActive = false` cho `Giặt không sấy khô` trên Neon qua `npx prisma db seed`.

## 4. Kết quả kiểm thử & Lỗi còn tồn tại
- `npx prisma validate`: Thành công.
- `npx tsc --noEmit`: Pass (0 lỗi).
- `npm run build`: Thành công, toàn bộ 31 route/API build sạch.
- Lỗi còn tồn tại: Không có.

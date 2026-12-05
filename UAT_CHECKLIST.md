# UAT_CHECKLIST.md – KỊCH BẢN KIỂM THỬ UAT TRÊN TRÌNH DUYỆT THỰC TẾ

> **Lưu ý**: Chỉ sử dụng dữ liệu thử nghiệm riêng (ví dụ SĐT `0999000111`, tên `Khách Test UAT`). Không sử dụng dữ liệu khách hàng thật.

## 1. Khởi chạy ứng dụng Local
Mở terminal tại thư mục `d:\Projects\LyLy6` và chạy:
```bash
npm run dev
```
Sau đó mở trình duyệt tại: `http://localhost:3000` (kiểm tra cả chế độ **Desktop** và **Mobile** bằng DevTools `F12` → Toggle Device Toolbar).

---

## 2. Kịch bản Kiểm thử Khu vực Khách hàng

### UAT-01: Trang chủ & Bảng giá động (`/`)
- **Thao tác**: Mở `http://localhost:3000`.
- **Kết quả mong đợi**:
  - Hiển thị giao diện tiếng Việt, địa chỉ Ly Ly 6.
  - Bảng giá hiển thị đúng 3 dịch vụ từ Neon: `Giặt không sấy khô` (6.000đ/kg), `Giặt sấy khô` (7.000đ/kg), `Tẩy quần hoặc áo` (20.000đ/cái).

### UAT-02: Đăng ký tài khoản Khách hàng (`/dang-ky`)
- **Thao tác**: Nhấn *Đăng nhập* → chuyển sang `/dang-ky` (hoặc mở trực tiếp `/dang-ky`), nhập Họ tên `Khách Test UAT`, SĐT `0999000111`, Mật khẩu `Test@123456` → Nhấn **Đăng ký**.
- **Kết quả mong đợi**: Tạo tài khoản thành công và tự động chuyển hướng sang `/dat-lich`.

### UAT-03: Đặt lịch Giặt sấy Online (`/dat-lich`)
- **Thao tác**: Chọn 2 dịch vụ (ví dụ `Giặt sấy khô` ước tính `4.5` kg và `Tẩy quần hoặc áo` ước tính `1` cái), chọn *Yêu cầu lấy/giao tận nhà*, nhập địa chỉ thử nghiệm, nhấn **Xác nhận đặt lịch**.
- **Kết quả mong đợi**: Chuyển hướng sang `/don-hang`, hiển thị đơn mới với trạng thái Giặt sấy `PENDING_CONFIRMATION` và Thanh toán `UNPAID`.

### UAT-04: Theo dõi đơn hàng (`/don-hang`)
- **Thao tác**: Kiểm tra danh sách đơn trên `/don-hang`.
- **Kết quả mong đợi**: Chỉ hiển thị đơn của tài khoản đang đăng nhập, tách biệt rõ 3 trạng thái: Giặt sấy, Thanh toán, Giao nhận.

---

## 3. Kịch bản Kiểm thử Khu vực Quản trị (`/admin`)

### UAT-05: Đăng nhập Admin (`/dang-nhap`) & Dashboard (`/admin`)
- **Thao tác**: Đăng xuất (nếu đang ở tài khoản khách) hoặc mở tab ẩn danh, vào `/dang-nhap`, đăng nhập bằng `BOOTSTRAP_ADMIN_PHONE` và `BOOTSTRAP_ADMIN_PASSWORD`.
- **Kết quả mong đợi**: Chuyển hướng sang `/admin`, Sidebar hiển thị đầy đủ menu, Topbar hiển thị tên `Quản trị viên Ly Ly 6` và role `ADMIN`.

### UAT-06: Quản lý Khách hàng (`/admin/customers`)
- **Thao tác**: Vào `/admin/customers`, tìm kiếm bằng `0111` (4 số cuối) hoặc `Khách Test UAT`.
- **Kết quả mong đợi**: Tìm thấy `Khách Test UAT` và xem được lịch sử đơn hàng của khách.

### UAT-07: Tạo đơn tại quầy nhiều dịch vụ (`/admin/orders`)
- **Thao tác**: Vào `/admin/orders` → Nhấn **Tạo đơn tại quầy**, nhập SĐT `0999000222`, tên `Khách Quầy Test`, thêm cả 3 dịch vụ (`5` kg Giặt sấy khô, `2` kg Giặt không sấy khô, `1` cái Tẩy quần hoặc áo) → Kiểm tra tổng tiền hiển thị `67.000 ₫` → Nhấn **Xác nhận tạo đơn**.
- **Kết quả mong đợi**: Tạo đơn thành công, trạng thái `RECEIVED`, tổng tiền `67.000 ₫`.

### UAT-08: Quy trình Giặt sấy & Giao trả đồ (`/admin/orders/workflow`)
- **Thao tác**: Vào `/admin/orders/workflow`, tìm đơn vừa tạo, chuyển trạng thái lần lượt `RECEIVED → WASHING → DRYING → FOLDING → READY`, cuối cùng nhấn **Xác nhận đã giao đồ**.
- **Kết quả mong đợi**: Đơn chuyển sang `COMPLETED`, lịch sử trạng thái ghi nhận đầy đủ; trạng thái thanh toán vẫn giữ nguyên `UNPAID` (không tự động đánh dấu đã trả tiền).

### UAT-09: Thu tiền, Hoàn tiền & Báo cáo (`/admin/orders/[id]`, `/admin/payments`, `/admin/reports`)
- **Thao tác**:
  1. Mở chi tiết đơn `67.000 ₫`, thu tiền lần 1 `30.000 ₫` (Tiền mặt) → Kiểm tra còn nợ `37.000 ₫`, trạng thái `PARTIAL`.
  2. Thu tiền lần 2 `37.000 ₫` (Chuyển khoản) → Kiểm tra còn nợ `0 ₫`, trạng thái `PAID`.
  3. Thử nhấn **Hoàn tiền** `10.000 ₫` trên giao dịch đầu → Kiểm tra trạng thái chuyển sang `PARTIALLY_REFUNDED`.
  4. Kiểm tra `/admin/payments` và `/admin/reports` (lọc theo *Hôm nay*).
- **Kết quả mong đợi**: Số liệu Doanh thu ghi nhận, Tiền thực thu, Hoàn tiền, Công nợ khớp chính xác 100%.

### UAT-10: Giao nhận (`/admin/deliveries`)
- **Thao tác**: Vào `/admin/deliveries`, kiểm tra nhiệm vụ `PICKUP` từ đơn online ở UAT-03.
- **Kết quả mong đợi**: Hiển thị đúng địa chỉ và trạng thái nhiệm vụ.

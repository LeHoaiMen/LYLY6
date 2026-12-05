# UI_UX_SPECIFICATION.md – ĐẶC TẢ GIAO DIỆN NGƯỜI DÙNG

## 1. Nguyên tắc thiết kế chung
- **Ngôn ngữ**: 100% Tiếng Việt tự nhiên, rõ ràng.
- **Công nghệ**: Tailwind CSS + shadcn/ui.
- **Responsive**:
  - Website khách hàng: Ưu tiên **Mobile-First** (khách thường đặt lịch bằng điện thoại).
  - Trang quản trị: Tối ưu cho **Desktop & Tablet** tại quầy thu ngân.
- **Màu sắc & Nhận diện**: Tông màu sạch sẽ, tươi mát (Xanh dương/Teal làm chủ đạo kết hợp nền trắng/xám nhạt - `CHỜ XÁC NHẬN` bộ màu thương hiệu chính thức từ chủ cửa hàng).

## 2. Khu vực A: Website Khách hàng
1. **Header & Navigation**: Logo Ly Ly 6, Trang chủ, Dịch vụ & Bảng giá, Đặt lịch, Tra cứu đơn, Đăng nhập / Tài khoản.
2. **Trang chủ (`/`)**:
   - Hero section: Giới thiệu Ly Ly 6 tại KDC Hậu Thạnh Mỹ, Cái Răng, Cần Thơ + Nút "Đặt lịch giặt ngay".
   - Quy trình 4 bước đơn giản (Đặt lịch -> Nhận đồ -> Giặt sấy sạch -> Giao tận nơi).
   - Bảng giá tóm tắt & Cam kết chất lượng.
3. **Trang Dịch vụ & Bảng giá (`/dich-vu`, `/bang-gia`)**: Hiển thị danh sách dịch vụ lấy từ DB, ghi chú rõ "Giá tính theo khối lượng cân thực tế tại cửa hàng".
4. **Trang Đặt lịch (`/dat-lich`)**: Yêu cầu đăng nhập. Chọn dịch vụ bằng Selectable Cards (không nhập cân nặng), chọn hình thức giao nhận bằng 2 Selectable Cards (*Tự mang đến cửa hàng* / *Giao nhận tận nhà*). Nếu chọn *Giao nhận tận nhà*, hiển thị bản đồ **MapLibre GL JS + Goong** chọn riêng **Địa chỉ nhận đồ** và **Địa chỉ giao đồ** (tìm kiếm, kéo ghim, GPS tùy chọn, nhập thủ công khi hết hạn mức, nút *Xác nhận vị trí*, checkbox *"Địa chỉ giao đồ giống địa chỉ nhận đồ"*). **Không có** trường chọn ngày/giờ mong muốn.
   - Tại Trang Quản trị (`/admin/orders/[id]`): Hiển thị nút **"Gọi khách lấy hàng"** (khi đơn chờ lấy) và **"Gọi khách giao hàng"** (khi đơn đã giặt sấy xong) dùng `tel:` — không tự động đổi trạng thái khi nhấn nút gọi.
5. **Trang Lịch sử & Theo dõi đơn (`/don-hang`, `/don-hang/[code]`)**:
   - Danh sách đơn hàng với Badge trạng thái xử lý và Badge trạng thái thanh toán tách biệt.
   - Chi tiết đơn: Timeline tiến độ giặt sấy, bảng kê khối lượng thực tế & thành tiền, lịch sử thanh toán & công nợ còn lại.
6. **Trang Liên hệ & Chính sách (`/lien-he`, `/chinh-sach`)**: Địa chỉ, bản đồ, giờ mở cửa (`CHỜ XÁC NHẬN`), quy định bảo quản/đền bù (`CHỜ XÁC NHẬN`).

## 3. Khu vực B: Trang Quản trị (`/admin`)
- **Layout**: Sidebar bên trái (Dashboard, Đơn hàng, Quy trình giặt sấy, Giao nhận, Khách hàng, Dịch vụ, Sổ quỹ & Chốt ca, Chi phí, Báo cáo, Nhân viên) + Topbar hiển thị Chi nhánh hiện tại & Ca làm việc.
- **Dashboard (`/admin`)**: 4 thẻ KPI (Đơn mới hôm nay, Đang xử lý, Thực thu hôm nay [Tiền mặt / CK], Công nợ hiện tại) + Biểu đồ doanh thu.
- **Quản lý Đơn hàng (`/admin/orders`)**:
  - Bộ lọc nhanh theo Tab trạng thái (`Chờ xác nhận`, `Đang xử lý`, `Sẵn sàng`, `Tất cả`).
  - Nút **"Tạo đơn tại quầy"**: Tìm nhanh khách hàng theo SĐT, thêm dịch vụ, nhập số kg thực tế, chọn thu tiền ngay hoặc ghi nợ.
  - Màn hình Chi tiết đơn: Nút chuyển trạng thái, nút "Ghi nhận thanh toán" (chọn Tiền mặt / Chuyển khoản, nhập số tiền), xem lịch sử trạng thái.
- **Quy trình Giặt sấy (`/admin/workflow`)**: Giao diện dạng cột (Kanban) hoặc bảng phân nhóm theo trạng thái máy (`Đã nhận` -> `Đang giặt` -> `Đang sấy` -> `Đang gấp` -> `Sẵn sàng`) để nhân viên chuyển trạng thái nhanh 1 chạm.
- **Sổ quỹ & Chốt ca (`/admin/shifts`)**: Hiển thị số dư đầu ca, tổng thu Tiền mặt, tổng thu Chuyển khoản, tổng chi trong ca, và form nhập tiền mặt thực đếm khi chốt ca.

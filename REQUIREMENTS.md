# REQUIREMENTS.md – YÊU CẦU HỆ THỐNG LY LY 6

## 1. Khu vực A: Website Khách hàng (Public & Customer Portal)
1. **Trang chủ**: Giới thiệu tổng quan thương hiệu Ly Ly 6, điểm nổi bật, nút kêu gọi hành động (Đặt lịch ngay, Tra cứu đơn).
2. **Giới thiệu cửa hàng**: Thông tin địa chỉ, quy trình giặt sấy sạch sẽ, cam kết chất lượng.
3. **Danh sách dịch vụ**: Hiển thị các dịch vụ (Giặt, Sấy, Giặt sấy, Giặt đồ đặc biệt nếu có - `CHỜ XÁC NHẬN` danh mục chi tiết).
4. **Bảng giá**: Hiển thị giá theo đơn vị (kg/lần/món) lấy động từ cơ sở dữ liệu.
5. **Đăng ký & Đăng nhập**: Khách hàng bắt buộc xác thực trước khi đặt đơn online bằng **Số điện thoại và Mật khẩu** (không bắt buộc SMS OTP ở phiên bản đầu). Hỗ trợ chức năng **đổi mật khẩu** và **khôi phục mật khẩu** an toàn.
6. **Đặt lịch giặt sấy trực tuyến**:
   - Chọn dịch vụ, ghi chú loại đồ/yêu cầu đặc biệt (không yêu cầu nhập cân nặng).
   - Chọn hình thức giao nhận: **Tự mang đồ đến cửa hàng** hoặc **Giao nhận tận nhà**.
   - Nếu chọn **Giao nhận tận nhà**: chọn riêng **Địa chỉ nhận đồ (`PICKUP`)** và **Địa chỉ giao đồ (`DELIVERY`)** trên bản đồ tương tác **MapLibre GL JS + Goong** (tìm kiếm, kéo ghim, GPS tùy chọn, nhập địa chỉ thủ công khi hết hạn mức/lỗi GPS, xác nhận vị trí); hỗ trợ checkbox *"Địa chỉ giao đồ giống địa chỉ nhận đồ"*. **Không có** trường thời gian mong muốn lấy/giao hàng; cửa hàng sẽ chủ động gọi điện cho khách.
7. **Theo dõi trạng thái đơn hàng**: Xem tiến độ xử lý đơn hàng theo thời gian thực (Chờ xác nhận -> Đã nhận đồ -> Đang giặt -> Đang sấy -> Hoàn tất -> Đang giao / Đã giao).
8. **Lịch sử đơn hàng**: Xem lại các đơn đã đặt, chi tiết khối lượng thực tế, số tiền đã thanh toán, công nợ còn lại.
9. **Thông tin liên hệ & Chính sách**: Địa chỉ, bản đồ, giờ mở cửa (`CHỜ XÁC NHẬN`), chính sách đền bù/bảo quản đồ (`CHỜ XÁC NHẬN`).

## 2. Khu vực B: Trang Quản trị (Admin & Staff Portal)
1. **Dashboard tổng quan**: Thống kê nhanh theo ngày/tháng (Số đơn mới, đơn đang xử lý, doanh thu, thực thu tiền mặt/chuyển khoản, công nợ).
2. **Quản lý đơn hàng (Tại quầy & Online)**:
   - Tiếp nhận và xác nhận đơn online.
   - Tạo đơn trực tiếp cho khách vãng lai/tại cửa hàng.
   - Cập nhật khối lượng thực tế (kg) sau khi cân đồ để chốt giá đơn hàng.
   - Ghi nhận lịch sử thay đổi trạng thái.
3. **Quản lý quy trình giặt sấy**: Bảng theo dõi trạng thái xử lý (Kanban hoặc danh sách lọc theo trạng thái: Chờ xử lý, Đang giặt, Đang sấy, Gấp/Đóng gói, Sẵn sàng giao).
4. **Quản lý khách hàng**: Tìm kiếm theo SĐT, xem lịch sử đơn, quản lý công nợ, chống tạo trùng lặp khách hàng.
5. **Quản lý dịch vụ & Bảng giá**: Thêm/sửa/ẩn dịch vụ, cấu hình đơn giá theo chi nhánh/thời điểm.
6. **Quản lý thanh toán**: Ghi nhận thanh toán (Tiền mặt / Chuyển khoản), hỗ trợ thanh toán một phần, nhiều lần, hoàn tiền.
7. **Quản lý doanh thu & Công nợ**: Theo dõi giá trị đơn hàng, tiền thực thu, công nợ chưa thu.
8. **Quản lý chi phí**: Ghi nhận các khoản chi vận hành (điện, nước, xà phòng, lương, mặt bằng, khác).
9. **Sổ quỹ & Chốt ca**: Theo dõi dòng tiền vào/ra theo ca làm việc, phân tách Tiền mặt và Chuyển khoản, thực hiện chốt ca.
10. **Quản lý giao nhận**: Danh sách đơn cần lấy tận nhà / giao tận nhà, phân công nhân viên giao nhận, theo dõi lịch sử giao nhận (`DeliveryTaskHistory`) và lý do thất bại.
11. **Quản lý nhân viên & Phân quyền**: Tạo tài khoản nhân viên, gán vai trò (RBAC), khóa/mở tài khoản.
12. **Báo cáo thống kê**: Báo cáo theo dõi riêng **Tiền thực thu** và **Doanh thu dịch vụ được ghi nhận**; theo dõi chi phí, hoàn tiền, công nợ và lợi nhuận ước tính (không đồng nhất dòng tiền với lợi nhuận kế toán). Hỗ trợ lọc theo **ngày, tháng, năm và khoảng thời gian**.

## 3. Yêu cầu phi chức năng
- **Hiệu năng**: Tải trang nhanh, tối ưu cho cả thiết bị di động (khách hàng) và máy tính/tablet tại quầy (nhân viên).
- **Bảo mật**: Phân quyền kiểm tra ở Server, mã hóa mật khẩu, không lộ thông tin nhạy cảm, bảo vệ dữ liệu tài chính (không cho phép xóa).
- **Khả năng mở rộng**: Sẵn sàng cho mô hình đa chi nhánh (`Branch`).

## 4. Trạng thái triển khai phát hành v1
- Đạt: đăng ký/đăng nhập/đăng xuất khách, đặt lịch `DROP_OFF`, xem danh sách và chi tiết đơn của chính mình, theo dõi tiến độ giặt sấy, tạo/xử lý đơn tại quầy, thu tiền/hoàn tiền, giao nhận cho đơn đã có nhiệm vụ.
- Chờ migration để dùng Production: nhận và giao tận nhà (`PICKUP_DELIVERY`) đã có xác thực vị trí phía server (token + nonce bền vững); không tạo đơn với tọa độ chưa xác minh.
- Chưa triển khai: xác nhận vị trí backend (token + nonce bền vững), chỉnh sửa hồ sơ/đổi mật khẩu khách, quên mật khẩu, thông báo trong website, PWA, địa chỉ yêu thích, đặt lại đơn, gợi ý dịch vụ thường dùng, thu hồi session mọi thiết bị.
- Cấu hình Production và smoke test: xem `RELEASE_CHECKLIST.md`.

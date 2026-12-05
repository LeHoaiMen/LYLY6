# API_SPECIFICATION.md – ĐẶC TẢ API (NEXT.JS ROUTE HANDLERS)

Tất cả API sử dụng chuẩn JSON, trả về HTTP Status Code rõ ràng (`200`, `201`, `400`, `401`, `403`, `404`, `500`). Mọi endpoint (trừ Public) đều kiểm tra Session và RBAC ở Server.

## 1. Nhóm Xác thực (`/api/auth`)
- `POST /api/auth/register`: Đăng ký tài khoản khách hàng mới bằng SĐT + Mật khẩu (kiểm tra trùng SĐT; nếu SĐT đã có `CustomerProfile` tại quầy thì liên kết vào `User` mới).
- `POST /api/auth/login`: Đăng nhập bằng SĐT + Mật khẩu.
- `POST /api/auth/logout`: Đăng xuất, hủy session.
- `GET /api/auth/me`: Lấy thông tin người dùng hiện tại và vai trò.
- `POST /api/auth/change-password`: Đổi mật khẩu (yêu cầu đăng nhập và xác thực mật khẩu cũ).
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password`: Quy trình khôi phục mật khẩu an toàn qua token có thời hạn.

## 2. Nhóm Public (`/api/public`)
- `GET /api/public/services`: Lấy danh sách dịch vụ và bảng giá đang hoạt động (`isActive = true`).

## 3. Nhóm Khách hàng (`/api/customer`) - Yêu cầu role `CUSTOMER`
- `GET /api/customer/orders`: Lấy danh sách đơn hàng của chính khách hàng đang đăng nhập.
- `POST /api/customer/orders`: Tạo đơn đặt lịch online mới (trạng thái mặc định `PENDING_CONFIRMATION`).
- `GET /api/customer/orders/[id]`: Xem chi tiết đơn hàng (chỉ trả về nếu `order.customerId` khớp với user).
- `GET /api/customer/orders/[id]/addresses`: Lấy địa chỉ `PICKUP` và `DELIVERY` của đơn hàng (chỉ trả về nếu thuộc về khách hàng).
- `PUT /api/customer/orders/[id]/addresses`: Lưu/cập nhật địa chỉ nhận đồ (`PICKUP`) hoặc giao đồ (`DELIVERY`) kèm tọa độ `latitude`/`longitude` (kiểm tra phạm vi tọa độ tại Server; chỉ cho phép khi đơn ở trạng thái `PENDING_CONFIRMATION` hoặc `CONFIRMED`).
- `GET /api/maps/geocode` & `GET /api/maps/reverse`: Proxy phía Server gọi API Geocoding/Reverse Geocoding của **Goong** (dùng `GOONG_REST_API_KEY` ở Server, kiểm soát hạn mức miễn phí và fallback về nhập thủ công khi hết hạn mức; không lộ key bí mật ra Frontend).

## 4. Nhóm Quản trị Đơn hàng (`/api/admin/orders`) - Yêu cầu `ADMIN | MANAGER | STAFF`
- `GET /api/admin/orders`: Danh sách đơn hàng (lọc theo trạng thái, loại đơn, ngày, SĐT, mã đơn).
- `POST /api/admin/orders`: Tạo đơn hàng tại quầy (tìm khách theo SĐT, tạo mới nếu chưa có).
- `GET /api/admin/orders/[id]`: Chi tiết đơn hàng, lịch sử trạng thái, lịch sử thanh toán.
- `PATCH /api/admin/orders/[id]/confirm`: Xác nhận đơn online, cập nhật khối lượng thực tế và **chốt giá snapshot**.
- `PATCH /api/admin/orders/[id]/status`: Chuyển trạng thái đơn hàng (tự động ghi `OrderStatusHistory`).

## 5. Nhóm Thanh toán & Tài chính (`/api/admin/payments`, `/api/admin/expenses`, `/api/admin/shifts`)
- `POST /api/admin/payments`: Ghi nhận thanh toán (`PAYMENT`) hoặc hoàn tiền (`REFUND` - bắt buộc truyền `parentTransactionId`) cho đơn hàng. Tự động cập nhật `paidAmount`, `debtAmount` và `paymentStatus` trong transaction. (Không có API `DELETE`).
- `GET /api/admin/expenses`: Danh sách chi phí.
- `POST /api/admin/expenses`: Tạo khoản chi mới (kèm `incurredAt` và `method`). (Không có API `DELETE`).
- `POST /api/admin/shifts/open`: Mở ca làm việc mới.
- `POST /api/admin/shifts/[id]/adjust`: Tạo `CashAdjustment` điều chỉnh quỹ có lý do và ghi `AuditLog`.
- `POST /api/admin/shifts/[id]/close`: Chốt ca, tính `cashIn`, `cashOut`, `transferIn`, `transferOut`, `expectedCash`, `actualCash` và `discrepancy`.

## 6. Nhóm Khách hàng, Dịch vụ, Giao nhận, Nhân viên & Báo cáo
- `GET /api/admin/customers`, `POST /api/admin/customers`, `PATCH /api/admin/customers/[id]`
- `GET /api/admin/services`, `POST /api/admin/services`, `PATCH /api/admin/services/[id]`
- `GET /api/admin/deliveries`, `PATCH /api/admin/deliveries/[id]` (Phân công shipper, cập nhật trạng thái giao nhận)
- `GET /api/admin/users`, `POST /api/admin/users`, `PATCH /api/admin/users/[id]` (Chỉ `ADMIN`)
- `GET /api/admin/reports/summary`: Báo cáo tách biệt Tiền thực thu, Doanh thu dịch vụ ghi nhận, Chi phí, Hoàn tiền, Công nợ và Lợi nhuận ước tính. Hỗ trợ query params lọc theo `period` (`day` | `month` | `year` | `custom`), `fromDate`, `toDate` (Chỉ `ADMIN | MANAGER`).

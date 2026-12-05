# RBAC.md – PHÂN QUYỀN HỆ THỐNG

Hệ thống áp dụng kiểm soát truy cập dựa trên vai trò (**Role-Based Access Control - RBAC**) thông qua 3 bảng `Role`, `Permission`, `RolePermission` trong cơ sở dữ liệu, được thực thi **bắt buộc ở phía Server** (Middleware + API Route/Service Guard).

## 1. Danh sách Vai trò (Roles)
1. **`ADMIN` (Chủ cửa hàng)**: Toàn quyền trên hệ thống và tất cả chi nhánh.
2. **`MANAGER` (Quản lý cửa hàng)**: Quản lý vận hành, đơn hàng, bảng giá, chi phí, sổ quỹ, xem báo cáo chi nhánh được giao.
3. **`STAFF` (Nhân viên quầy / Giặt sấy)**: Tạo đơn tại quầy, xác nhận đơn online, cân đồ chốt giá, đổi trạng thái giặt sấy, thu tiền đơn hàng, mở/chốt ca.
4. **`SHIPPER` (Nhân viên giao nhận)**: Xem danh sách nhiệm vụ giao nhận được phân công, cập nhật trạng thái lấy/giao đồ.
5. **`CUSTOMER` (Khách hàng)**: Đặt đơn online, xem lịch sử và chi tiết đơn hàng của chính mình.

## 2. Ma trận Phân quyền (Permission Matrix)

| Chức năng / Tài nguyên | ADMIN | MANAGER | STAFF | SHIPPER | CUSTOMER |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Xem trang chủ, dịch vụ, bảng giá | ✅ | ✅ | ✅ | ✅ | ✅ |
| Đặt đơn online | ❌ | ❌ | ❌ | ❌ | ✅ |
| Xem đơn hàng của chính mình | ❌ | ❌ | ❌ | ❌ | ✅ |
| Xem tất cả đơn hàng chi nhánh | ✅ | ✅ | ✅ | ❌ (Chỉ đơn giao) | ❌ |
| Tạo đơn tại quầy / Xác nhận đơn | ✅ | ✅ | ✅ | ❌ | ❌ |
| Cập nhật trạng thái giặt sấy | ✅ | ✅ | ✅ | ❌ | ❌ |
| Ghi nhận thanh toán (Thu tiền) | ✅ | ✅ | ✅ | ✅ (Thu hộ COD nếu có) | ❌ |
| Hoàn tiền (`REFUND`) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Sửa/Xóa giao dịch tài chính | ❌ (Cấm) | ❌ (Cấm) | ❌ (Cấm) | ❌ (Cấm) | ❌ (Cấm) |
| Quản lý Dịch vụ & Bảng giá | ✅ | ✅ | ❌ | ❌ | ❌ |
| Quản lý Chi phí (`Expense`) | ✅ | ✅ | ✅ (Tạo) | ❌ | ❌ |
| Mở & Chốt ca (`CashShift`) | ✅ | ✅ | ✅ | ❌ | ❌ |
| Xem Báo cáo doanh thu & Lợi nhuận | ✅ | ✅ | ❌ | ❌ | ❌ |
| Quản lý Nhân viên & Phân quyền | ✅ | ❌ | ❌ | ❌ | ❌ |
| Cấu hình Chi nhánh | ✅ | ❌ | ❌ | ❌ | ❌ |

## 3. Phạm vi Chi nhánh ở phía Server
- `ADMIN` được phép trên mọi chi nhánh.
- `MANAGER` và `STAFF` chỉ được phép trên `branchId` được gán; thiếu `branchId` phải bị từ chối, không được hiểu là truy cập toàn cục.
- `SHIPPER` chỉ xem/cập nhật nhiệm vụ được phân công trong chi nhánh của mình. Người được phân công phải đang hoạt động, có role `SHIPPER` và cùng chi nhánh với nhiệm vụ.
- Route Handler phải kiểm tra session, role/permission và phạm vi bản ghi phía server; ẩn menu ở client không thay thế các kiểm tra này.

# BUSINESS_RULES.md – QUY TẮC NGHIỆP VỤ CỐT LÕI

Mọi logic xử lý tại Backend (API/Server Actions) và Database phải tuân thủ nghiêm ngặt các quy tắc sau:

## 1. Quy tắc Khách hàng
- **BR-01 (Định danh duy nhất & Đồng bộ)**: `CustomerProfile.phone` là nguồn chuẩn duy nhất cho khách hàng. Khi khách vãng lai (đã có `CustomerProfile`) đăng ký tài khoản web (`User`), hệ thống liên kết `CustomerProfile.userId -> User.id` và đồng bộ `phone` trong cùng transaction. Không tạo trùng lặp khách hàng.
- **BR-02 (Xác thực đặt đơn Online)**: Khách hàng bắt buộc phải đăng ký và đăng nhập bằng **Số điện thoại và Mật khẩu** mới có thể tạo đơn hàng trực tuyến. Hệ thống hỗ trợ đổi mật khẩu và khôi phục mật khẩu an toàn.
- **BR-03 (Quyền riêng tư đơn hàng)**: Khách hàng chỉ được xem danh sách và chi tiết đơn hàng của chính mình (`customerId` khớp với tài khoản đang đăng nhập).

## 2. Quy tắc Đơn hàng & Định giá
- **BR-04 (Mã đơn hàng riêng)**: Mỗi đơn hàng có một mã duy nhất dễ đọc (ví dụ: `LL6-YYYYMMDD-XXXX`) để khách hàng và nhân viên tra cứu.
- **BR-05 (Xác nhận đơn Online)**: Đơn hàng đặt từ Website mặc định ở trạng thái `PENDING_CONFIRMATION` (Chờ xác nhận). Nhân viên phải kiểm tra và xác nhận đơn.
- **BR-06 (Tính giá theo khối lượng thực tế, làm tròn & phụ phí)**:
  - Khi đặt online, khách có thể ước lượng hoặc chưa có khối lượng.
  - Giá chính thức được tính dựa trên **khối lượng thực tế** (kg/món) nhân với **đơn giá hiện hành** trong bảng giá do Quản trị cấu hình.
  - Quản trị viên được cấu hình **khối lượng tối thiểu**, **quy tắc làm tròn** (ví dụ: làm tròn lên 0.5kg hoặc không làm tròn) và **phụ phí** theo từng dịch vụ. Chưa áp dụng mức tối thiểu cố định khi chưa có xác nhận.
- **BR-07 (Chốt giá tại thời điểm xác nhận - Full Snapshot)**: Khi đơn hàng được xác nhận/cân đo, `OrderItem` phải lưu cứng `serviceName`, `unit`, `unitPrice`, `minWeight`, `roundingRule`, `surcharge`, `actualWeight`, `billableWeight` và `subtotal`. Việc thay đổi bảng giá sau này **không được làm thay đổi** các đơn hàng đã xác nhận.
- **BR-08 (Lịch sử trạng thái)**: Mọi thay đổi trạng thái đơn hàng (`OrderStatus`) đều phải ghi lại một bản ghi vào bảng `OrderStatusHistory` gồm: trạng thái cũ, trạng thái mới, người thực hiện, thời gian, ghi chú.

## 3. Quy tắc Tài chính, Thanh toán & Sổ quỹ
- **BR-09 (Tách biệt Giao hàng và Thanh toán)**: Trạng thái hoàn thành/giao hàng (`COMPLETED`) **không đồng nghĩa** với đã thanh toán (`PAID`). Trạng thái thanh toán (`UNPAID`, `PARTIAL`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`) được tính toán độc lập dựa trên `netPaidAmount = SUM(PAYMENT) - SUM(REFUND)` và `debtAmount = MAX(0, totalAmount - netPaidAmount)`.
- **BR-10 (Thanh toán & Hoàn tiền liên kết)**:
  - Hỗ trợ thanh toán nhiều lần, thanh toán một phần.
  - Mọi giao dịch hoàn tiền (`REFUND`) **bắt buộc** liên kết với giao dịch thu tiền gốc (`parentTransactionId`), không được hoàn vượt quá số tiền còn lại của giao dịch gốc. Phân biệt rõ hoàn tiền một phần (`PARTIALLY_REFUNDED`) và hoàn tiền toàn bộ (`REFUNDED`).
- **BR-11 (Tách biệt phương thức thanh toán)**: Mọi giao dịch thu/chi/hoàn tiền phải ghi rõ phương thức: `CASH` (Tiền mặt) hoặc `BANK_TRANSFER` (Chuyển khoản).
- **BR-12 (Bất biến lịch sử tài chính - Append-only)**: Tuyệt đối **không xóa** (hard delete) các bản ghi giao dịch thanh toán (`PaymentTransaction`), chi phí (`Expense`), hoặc bản ghi chốt ca (`CashShift`). Nếu nhập sai, phải tạo giao dịch điều chỉnh/hoàn tiền để giữ nguyên dấu vết kiểm toán (Audit Trail).
- **BR-13 (Phân biệt chỉ số tài chính & Báo cáo)**:
  - **Doanh thu dịch vụ được ghi nhận**: Tổng giá trị các đơn hàng đã xác nhận/hoàn tất trong kỳ.
  - **Tiền thực thu (Dòng tiền)**: Tổng tiền đã thu (`PAYMENT`) trừ đi tiền đã hoàn (`REFUND`) trong kỳ.
  - **Công nợ**: Tổng giá trị đơn hàng trừ đi tiền thực thu của các đơn chưa thanh toán đủ.
  - **Lợi nhuận ước tính**: Không đồng nhất dòng tiền với lợi nhuận kế toán; báo cáo hiển thị tách biệt dòng tiền thực thu, doanh thu ghi nhận, chi phí vận hành (`Expense`), hoàn tiền và lợi nhuận ước tính. Mọi báo cáo hỗ trợ lọc theo ngày, tháng, năm và khoảng thời gian.

## 4. Quy tắc Phân quyền & Địa chỉ Bản đồ
- **BR-14 (Kiểm tra tại Server)**: Mọi thao tác đọc/ghi dữ liệu nhạy cảm, đổi trạng thái, thu tiền, sửa bảng giá đều phải kiểm tra quyền hạn (`Role` & `Permission`) ở phía máy chủ (Server-side), không chỉ ẩn/hiện nút trên giao diện.
- **BR-15 (Địa chỉ giao nhận bản đồ & Quyền sửa)**:
  - Đơn giao nhận tại nhà (`PICKUP_DELIVERY`) phải có đủ 2 bản ghi `OrderAddress` (`PICKUP` và `DELIVERY`), không trùng loại trong cùng 1 đơn.
  - Tọa độ (`latitude` ∈ `[-90, 90]`, `longitude` ∈ `[-180, 180]`) phải được kiểm tra ở Server và lưu snapshot gắn với đơn hàng.
  - Khách hàng chỉ được sửa địa chỉ đơn hàng của chính mình khi đơn ở trạng thái `PENDING_CONFIRMATION` hoặc `CONFIRMED`. Nhân viên/Quản lý sửa địa chỉ đơn hàng phải ghi `AuditLog`.
- **BR-16 (Chính sách Goong & Quy trình gọi điện chủ động)**:
  - Chỉ sử dụng hạn mức miễn phí của Goong; không tự động nâng cấp, nạp tiền hay chuyển nhà cung cấp trả phí. Khi hết hạn mức, chuyển sang nhập địa chỉ thủ công.
  - Không cho khách chọn ngày/giờ mong muốn lấy hoặc giao hàng. Cửa hàng chủ động gọi điện qua nút **"Gọi khách lấy hàng"** / **"Gọi khách giao hàng"** (`tel:`); việc nhấn nút gọi không tự động thay đổi trạng thái đơn hàng.

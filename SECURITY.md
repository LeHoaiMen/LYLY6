# SECURITY.md – THIẾT KẾ BẢO MẬT HỆ THỐNG

## 1. Xác thực & Phiên làm việc (Authentication & Session)
- **Mật khẩu**: Băm bằng thuật toán an toàn (`bcrypt` hoặc `argon2`), tuyệt đối không lưu plain-text.
- **Đổi & Khôi phục mật khẩu**:
  - Đổi mật khẩu bắt buộc xác thực mật khẩu hiện tại.
  - Khôi phục mật khẩu sử dụng token ngẫu nhiên một lần (one-time token) có thời hạn ngắn, không gửi mật khẩu cũ hay mật khẩu mới qua kênh không an toàn.
- **Session/Token**: Sử dụng HTTP-only, Secure, SameSite=Lax cookies (hoặc JWT ký bằng `AUTH_SECRET` lưu trong HTTP-only cookie) để chống XSS và CSRF.
- **Cổng đăng nhập hợp nhất**: `/dang-nhap` xác thực CUSTOMER bằng số điện thoại và tài khoản quản trị bằng username theo đúng hai cơ chế hiện có; vai trò chỉ lấy từ database sau khi xác thực. Lỗi thông tin đăng nhập, tài khoản bị khóa và trùng định danh đều trả thông báo chung, không tạo session.
- **Chống open redirect**: Tham số `next` chỉ chấp nhận đường dẫn nội bộ cùng origin, bị giới hạn theo vai trò; CUSTOMER không thể chuyển tới `/admin`, tài khoản quản trị không bị chuyển sang khu vực khách hàng.
- **Tài khoản bị khóa**: Kiểm tra `user.isActive === true` tại mỗi request xác thực.

## 2. Phân quyền & Kiểm soát truy cập (Authorization)
- **Server-side Enforcement**: Mọi API Route và Server Action đều phải gọi hàm `requireAuth()` và `requireRole([...])` trước khi truy vấn hoặc thay đổi dữ liệu.
- **Chống IDOR (Insecure Direct Object Reference)**:
  - Ở API khách hàng (`/api/customer/orders/[id]`), luôn kèm điều kiện `where: { id, customerId: currentUser.customerProfile.id }` để khách hàng không thể xem đơn của người khác bằng cách đoán ID/mã đơn.
  - Ở API nhân viên, kiểm tra `branchId` thuộc quyền quản lý của nhân viên đó.

## 3. Bảo vệ Dữ liệu & Đầu vào
- **Validation**: Sử dụng `Zod` để validate toàn bộ payload đầu vào (kiểu dữ liệu, số dương, định dạng SĐT) ở phía Server.
- **Chống SQL Injection**: Sử dụng Prisma ORM với parameterized queries.
- **Tính toàn vẹn tài chính & Kiểm toán**: Không cung cấp API `DELETE` cho `PaymentTransaction`, `Expense`, `CashShift`, `CashAdjustment`, `OrderStatusHistory`. Sử dụng `prisma.$transaction` cho mọi thao tác tiền tệ và ghi `AuditLog` cho các hành động nhạy cảm (hoàn tiền, điều chỉnh quỹ, đổi bảng giá, phân quyền, khóa tài khoản).

## 4. Quản lý Bí mật (Secrets Management)
- Toàn bộ thông tin nhạy cảm (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `GOONG_REST_API_KEY`, thông tin tài khoản ngân hàng/API thanh toán nếu có) chỉ lưu trong `.env.local` và Environment Variables của Vercel.
- Phân biệt rõ `NEXT_PUBLIC_GOONG_MAPTILES_KEY` (chỉ dùng render map tiles ở client, cần giới hạn domain trên Goong Console) và `GOONG_REST_API_KEY` (chỉ dùng ở Server Proxy `/api/maps/*`, tuyệt đối không lộ ra Frontend).
- Không commit `.env.local` lên Git (đưa vào `.gitignore`).

## 5. Trạng thái bảo mật release v1 (đối chiếu code)
- `/tai-khoan` nằm trong `isCustomerOnlyPath`; CUSTOMER được phép, mọi role nhân viên/quản trị bị proxy và server page từ chối. Người chưa đăng nhập bị chuyển tới `/dang-nhap?next=%2Ftai-khoan`.
- Session: cookie `lyly6_session` HttpOnly, Secure trên production, SameSite=Lax, Path=/. Mặc định 7 ngày cho role quản trị/nhân viên; CUSTOMER chọn "Ghi nhớ đăng nhập" → 30 ngày; CUSTOMER không chọn → session cookie hết khi đóng trình duyệt. Chưa có `sessionVersion` nên **chưa thu hồi được session trên mọi thiết bị** khi đổi mật khẩu; không tuyên bố tính năng này.
- API tạo đơn khách hàng lấy `customerProfileId` và `userId` từ session, không tin dữ liệu phân quyền do frontend gửi. API chi tiết đơn lọc theo `{ id, customerId }`.
- Giao nhận tận nhà có luồng xác nhận phía server: token ký bằng `AUTH_SECRET`, gắn user/session/type/tọa độ/địa chỉ/hạn 15 phút; nonce hash lưu bền vững và tiêu thụ nguyên tử trong transaction tạo đơn. Không dùng boolean từ frontend làm bằng chứng. Cần áp dụng migration nonce trước khi dùng trên Production.
- Chưa có API chỉnh sửa hồ sơ, đổi mật khẩu hoặc quên mật khẩu cho CUSTOMER; `PasswordResetToken` chỉ tồn tại trong schema.
- Không có secret/connection string/API key thật trong source đã rà soát; `.env*` nằm trong `.gitignore` (ngoại lệ `.env.example`). Các dòng `console.log` chỉ nằm trong script seed, không in secret.
- Migration nonce cho xác nhận vị trí đang ở dạng thiết kế, chưa tạo/chạy; cần phê duyệt riêng trước khi bật lại giao nhận tận nhà.

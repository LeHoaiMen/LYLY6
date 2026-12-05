# SECURITY.md – THIẾT KẾ BẢO MẬT HỆ THỐNG

## 1. Xác thực & Phiên làm việc (Authentication & Session)
- **Mật khẩu**: Băm bằng thuật toán an toàn (`bcrypt` hoặc `argon2`), tuyệt đối không lưu plain-text.
- **Đổi & Khôi phục mật khẩu**:
  - Đổi mật khẩu bắt buộc xác thực mật khẩu hiện tại.
  - Khôi phục mật khẩu sử dụng token ngẫu nhiên một lần (one-time token) có thời hạn ngắn, không gửi mật khẩu cũ hay mật khẩu mới qua kênh không an toàn.
- **Session/Token**: Sử dụng HTTP-only, Secure, SameSite=Lax cookies (hoặc JWT ký bằng `AUTH_SECRET` lưu trong HTTP-only cookie) để chống XSS và CSRF.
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

# PHASE_2_TEST_REPORT.md – BÁO CÁO KIỂM THỬ TÍCH HỢP GIAI ĐOẠN 2

## 1. Hạng mục đã kiểm thử & Đạt
- **Cơ sở dữ liệu & Prisma (`prisma/schema.prisma`)**:
  - `npx prisma validate`: Đạt (19 Model, 11 Enum, khớp `DATABASE_DESIGN.md`).
  - Dữ liệu seed trên Neon: Đạt (`LL6-CT01`, 5 Roles, 17 Permissions, tài khoản `ADMIN`, 3 dịch vụ chính thức).
- **TypeScript & Build (`npx tsc --noEmit`, `npm run build`)**:
  - Đạt 0 lỗi TypeScript; toàn bộ 31 route/API build sạch.
- **Bảo mật & RBAC phía Server**:
  - `src/proxy.ts` bảo vệ `/admin/*`, `/dat-lich/*`, `/don-hang/*`.
  - Mọi API `/api/admin/*` kiểm tra `requireRole` / `requirePermission` ở Server.
  - `/api/customer/orders` lọc theo `customerId: user.customerProfileId` (chống IDOR).
  - Giao dịch tài chính (`PaymentTransaction`) bất biến (không có API `DELETE`/`PATCH`), mọi thao tác tiền tệ chạy trong `prisma.$transaction`.
- **Luồng nghiệp vụ & Tính toán**:
  - Đơn hàng hỗ trợ kết hợp 1, 2 hoặc cả 3 dịch vụ, khối lượng lẻ `0.01 kg`, lưu snapshot `OrderItem` (`BR-07`), ghi `OrderStatusHistory` (`BR-08`).
  - Thanh toán hỗ trợ toàn bộ, một phần, nhiều lần (`CASH` / `BANK_TRANSFER`) và hoàn tiền (`REFUND` liên kết `parentTransactionId`).
  - Trạng thái giao hàng (`COMPLETED`) tách biệt hoàn toàn với trạng thái thanh toán (`BR-09`).
  - Báo cáo `/admin/reports` tách biệt Doanh thu ghi nhận, Tiền thực thu, Hoàn tiền, Công nợ, Chi phí và Lợi nhuận ước tính.

## 2. Lỗi đã sửa trong Giai đoạn 2
- Điều chỉnh `Next.js 16.5` Cache Components (`export const instant = false` cho `AdminLayout` và `HomePage`).
- Chuyển `middleware.ts` sang `src/proxy.ts` theo chuẩn Next.js 16.5.
- Hạ cấp Prisma từ `8.0.0-rc.28` xuống `7.10.1` ổn định và cấu hình `PrismaPg` adapter + `process.loadEnvFile(".env.local")`.
- Tối ưu `prisma/seed.ts` bằng `createMany({ skipDuplicates: true })` để tránh timeout transaction.

## 3. Hạng mục chưa thể kiểm thử thực tế (Cần kiểm thử UAT trên trình duyệt)
- Kiểm thử tương tác giao diện trực quan (Desktop/Tablet/Mobile) trên trình duyệt thực tế với dữ liệu thao tác đầu-cuối của nhân viên và khách hàng.
- Các thông tin vận hành đang chờ Chủ cửa hàng bổ sung (`SĐT liên hệ`, `giờ mở cửa`, `chính sách đền bù`, `biểu phí giao nhận tận nhà`).

## 4. Kết luận
Hệ thống **Ly Ly 6** đã hoàn thành toàn bộ các module cốt lõi của Giai đoạn 2, build sạch và sẵn sàng để Chủ cửa hàng nghiệm thu / kiểm thử UAT trước khi triển khai lên Vercel.

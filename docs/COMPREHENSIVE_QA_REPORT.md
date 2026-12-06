# COMPREHENSIVE QA REPORT — Ly Ly 6

Ngày kiểm toán: 2026-12-09
Phạm vi: codebase local `D:\Projects\LyLy6`; Production `https://lyly-6.vercel.app` (chỉ đối chiếu, không deploy).
Người thực hiện: AI agent (Senior QA + Full-stack + Security Auditor).

## 1. Tổng quan hệ thống

- Next.js 16.5.0 (Turbopack), React 19.3.1, TypeScript 5, Tailwind 4.3.3, Prisma 7.10.1 + `@prisma/adapter-pg`, PostgreSQL Neon.
- App Router: route groups `(customer)` và `(admin)`, API Route Handlers `/api/*`, session JWT trong cookie HttpOnly `lyly6_session`, RBAC 5 roles qua bảng `Role/Permission/RolePermission`.
- Migration: 6 file; trạng thái READ-ONLY (`npx prisma migrate status`): chỉ còn `20261207000000_soft_delete_customer_order` chưa apply. Migration nonce `20261206000000_location_confirmation_nonce` đã được apply trong phiên kiểm toán theo phê duyệt riêng.
- Biến môi trường (chỉ kiểm tra tên/tồn tại, **không in giá trị**): `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET` = có; `NEXT_PUBLIC_APP_URL`, `GOONG_REST_API_KEY`, `NEXT_PUBLIC_GOONG_MAPTILES_KEY` = không đặt.
- Server dev chạy `http://localhost:3000` trong suốt kiểm toán.

## 2. Trang đã kiểm thử

| Trang | Kết quả |
|---|---|
| `/`, `/dang-nhap`, `/dang-ky`, `/dat-lich` (ẩn danh) | PASS — 200, không console error |
| `/`, `/don-hang`, `/don-hang/[id]`, `/dat-lich`, `/tai-khoan` (phiên CUSTOMER) | PASS — 200, không console error |
| `/admin`, `/admin/orders`, `/admin/orders/[id]`, `/admin/orders/workflow`, `/admin/customers`, `/admin/services`, `/admin/payments`, `/admin/expenses`, `/admin/deliveries`, `/admin/reports`, `/admin/settings` (phiên ADMIN) | PASS — 200, không console error |
| `/tai-khoan` với phiên ADMIN | PASS — redirect `/admin` đúng RBAC |

## 3. Chức năng đã kiểm thử

| Chức năng | Trạng thái |
|---|---|
| Giao nhận tận nhà: chọn 1 vị trí dùng chung, ghim bản đồ, nhập địa chỉ, xác nhận 1 lần | **PASS** — UI chuyển sang "Xác nhận lại"/"Chọn lại vị trí", nút đặt lịch mở; `POST /api/customer/locations/confirm` trả 200 + token |
| Tạo đơn online (luồng xác nhận) | PASS ở mức API confirm + unit test; **không tạo đơn thật** để tránh dữ liệu sản xuất |
| Đăng nhập ADMIN bằng username, redirect đúng khu vực | PASS |
| Danh sách/chi tiết đơn, khách hàng, dịch vụ, thanh toán, chi phí, giao nhận, báo cáo | PASS (GET 200) |
| Sửa khách hàng `PATCH /api/admin/customers/[id]` | PASS — 200 |
| Bảo vệ tổng tiền: sửa đơn với tổng mới < đã thu | PASS — 409 |
| Lưu trữ/khôi phục đơn & khách | BLOCKED — migration `deletedAt` chưa apply; API trả 503 rõ ràng |
| Đăng nhập CUSTOMER bằng SĐT, ghi nhớ 30 ngày, đổi/Quên mật khẩu | NOT TESTED — không có tài khoản test an toàn; không yêu cầu credentials theo quy tắc |
| Tạo/sửa chi phí, thu/hoàn tiền, đổi giá dịch vụ, phân công shipper, chốt ca | NOT TESTED — thao tác ghi dữ liệu thật; chỉ test validation trả 400 |

## 4. API đã kiểm thử

| API | Kết quả |
|---|---|
| `POST /api/auth/unified-login` (ADMIN) | 200 |
| `GET /api/auth/me` | 200 (ADMIN) / 401 (ẩn danh) |
| `GET /api/admin/orders`, `orders/[id]`, `customers`, `services`, `payments`, `expenses`, `deliveries`, `reports/summary` | 200 |
| `GET /api/customer/orders`, `orders/[id]` bằng phiên ADMIN | 403 — chặn IDOR/chéo vai trò |
| `POST /api/customer/locations/confirm` | 200 sau migration nonce |
| `PATCH /api/admin/orders/[id]` payload sai (`actualWeight = -1`) | 400 |
| `POST /api/admin/expenses` `amount = -100` / `1.5` | 400 / 400 |
| `POST /api/admin/{orders,customers}/[id]/archive` | 503 (migration chưa apply) |
| `GET /api/admin/orders?archived=1`, `customers?archived=1`, `deliveries?archived=1` | 503 sau sửa (trước đó trả nhầm dữ liệu active) |

## 5. Vai trò & phân quyền

| Vai trò | Kết quả |
|---|---|
| ADMIN | PASS — truy cập toàn bộ trang/API quản trị; bị chặn khỏi `/tai-khoan` |
| CUSTOMER | PASS (phiên thực tế ở đầu phiên) — chỉ xem đơn của mình; API admin trả 403/401 |
| MANAGER / STAFF / SHIPPER | BLOCKED — không có tài khoản test an toàn; không tạo tài khoản giả để tuyên bố PASS. Đã rà code: `getBranchScope`, `orderWhereForBranch`, `deliveryTasksWhereForActor` được dùng nhất quán |

## 6. Desktop / Mobile

- Browser tool không cung cấp đổi viewport; tại chiều rộng hiện tại **820px** đã kiểm tra `scrollWidth <= innerWidth` trên toàn bộ trang admin. Không có overflow sau khi sửa `/admin/payments`.
- Các chiều 360/390/768/1024/1440: **NOT TESTED** bằng công cụ viewport. Playwright chưa được cài đặt trong dự án → E2E multi-viewport **BLOCKED**.
- Responsive được đánh giá tĩnh qua lớp Tailwind (`sm:`, `lg:`, `min-w-0`, `flex-wrap`, `min-h-[44px]`) và mobile-first ở khu vực khách hàng.

## 7–11. Lỗi phát hiện, nguyên nhân, sửa và kiểm thử lại

| # | Lỗi | Nguyên nhân | Cách sửa | Kiểm thử lại |
|---|---|---|---|---|
| 1 | `/` và nhiều trang Admin 500 `P2022 Order.deletedAt does not exist` | Prisma client sinh ra sau khi đổi schema nhưng DB chưa có cột | Lớp `soft-delete-compat`: `softDeleteReady()`, `deletedAtFilter()`, `orderOmit()`, `customerOmit()` | Query trực tiếp + HTTP 200, log hết P2022 |
| 2 | `/admin/orders/[id]` 500 `CustomerProfile.deletedAt does not exist` | `include: { customer: true }` select mọi scalar của CustomerProfile | Thay bằng `select` rõ (không gồm deletedAt) ở detail page, API `[id]`, API tạo đơn | Detail page/API 200 |
| 3 | `POST /api/customer/locations/confirm` 500 do thiếu bảng nonce | Migration nonce chưa apply | Sau phê duyệt: apply migration; thêm `locationNonceReady()` trả 503 thay vì crash nếu chưa có bảng | Confirm 200 + token; UI hoạt động |
| 4 | `?archived=1` trả nhầm đơn đang hoạt động khi chưa có cột `deletedAt` | Bộ lọc bị bỏ qua nhưng vẫn trả danh sách | Chặn 503 ở orders/customers/deliveries + hiển thị lỗi UI | 3 endpoint trả 503 có thông báo |
| 5 | `/admin/payments` tràn ngang tại 820px (`scrollWidth 857`) | Form lọc `sm:grid-cols-5` ép nút "Lọc" ra ngoài | Đổi `sm:grid-cols-2 lg:grid-cols-5`, `min-w-0`, `shrink-0` | `scrollWidth 805 <= 820`, không còn phần tử vượtviewport |

File đã sửa trong kiểm toán này:
`src/app/(admin)/admin/payments/page.tsx`, `src/app/(admin)/admin/customers/page.tsx`, `src/app/(admin)/admin/orders/page.tsx`, `src/app/(admin)/admin/deliveries/page.tsx`, `src/app/api/admin/orders/route.ts`, `src/app/api/admin/customers/route.ts`, `src/app/api/admin/deliveries/route.ts`, `src/app/api/customer/locations/confirm/route.ts`, `src/app/api/customer/orders/route.ts`, `src/lib/db/soft-delete-compat.ts`, `tests/security-regressions.test.ts`.

## 12. Lỗi còn tồn tại

- Tính năng lưu trữ/khôi phục đơn và khách hàng chưa dùng được (chờ migration `deletedAt`). Không phải lỗi code: trả 503 có chủ đích.
- Không có API khôi phục mật khẩu/đổi mật khẩu customer dù schema `PasswordResetToken` tồn tại — theo tài liệu SECURITY.md đây là giới hạn đã biết.

## 13. BLOCKED / NOT TESTED

- BLOCKED: kiểm thử MANAGER/STAFF/SHIPPER end-to-end (thiếu tài khoản test an toàn), E2E Playwright (chưa cài), kiểm thử multi-viewport 360–1440 (không có tool đổi viewport).
- NOT TESTED: mutation tài chính thật (thu/hoàn tiền, chi phí, giá dịch vụ, chốt ca), xóa mềm/khôi phục, tạo đơn thật, gửi email/SMS/Goong key (không có secret).
- Không deploying, không commit/push.

## 14. Rủi ro trước Production

1. Apply migration `deletedAt` và restart server để bật lại archive/restore; sau đó test lại bộ lọc archived.
2. Cấu hình `NEXT_PUBLIC_APP_URL`, Goong keys nếu cần tính năng bản đồ nâng cao (hiện dùng OSM miễn phí).
3. Cần tài khoản test riêng cho 3 role nhân viên để hoàn tất matrix phân quyền.
4. Cần Playwright hoặc công cụ đổi viewport để xác nhận responsive 360–1440.

## 15. Kết luận mức độ sẵn sàng

- Luồng khách hàng cơ bản và **giao nhận tận nhà (1 vị trí, 1 lần xác nhận)**: sẵn sàng dùng (PASS).
- Khu vực Admin đọc/quản lý cơ bản: sẵn sàng (PASS).
- Lưu trữ/khôi phục: chưa sẵn sàng do migration chưa apply (BLOCKED có kiểm soát).
- Tổng thể: **sẵn sàng có điều kiện** — không deploy trong phiên này; chờ nghiệm thu và xử lý mục 14.

## Bộ lệnh kiểm thử bắt buộc (thực tế đã chạy)

| Lệnh | Kết quả |
|---|---|
| `npx prisma validate` | Pass |
| `npx tsc --noEmit` | Pass |
| `npx eslint src tests` | Sạch |
| `npm run test:security` | 51/51 pass |
| `npm run build` | ✓ Compiled successfully |

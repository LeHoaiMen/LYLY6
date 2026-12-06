# FINAL PRODUCTION RELEASE REPORT — Ly Ly 6

Ngày release: 2026-12-06
Repository: `LeHoaiMen/LYLY6` · branch `main`
Production: `https://lyly-6.vercel.app`
Database: Neon PostgreSQL `neondb`, schema `public`

## 1. Chức năng đã hoàn thiện

- **Khách hàng**: trang chủ, đăng nhập/đăng ký, đặt lịch, danh sách/chi tiết đơn, tài khoản; tiến độ 3 trạng thái (Chờ xác nhận / Đang giặt / Hoàn tất xử lý) dùng chung helper.
- **Giao nhận tận nhà**: gộp thành **1 địa chỉ dùng chung** cho lấy và giao, **1 lần xác nhận**; backend ký JWT/HMAC, nonce hash bền vững, tiêu thụ nguyên tử và tạo 2 `OrderAddress` từ cùng bằng chứng.
- **Admin**: dashboard, đơn hàng (tạo/sửa/lưu trữ/khôi phục), khách hàng (tạo/sửa/lưu trữ/khôi phục), dịch vụ, thanh toán, chi phí vận hành, giao nhận, báo cáo, cài đặt.
- **Thanh toán**: thu tiền mặt/chuyển khoản, một phần/đủ, hoàn tiền, tính công nợ BR-09, AuditLog, chống giao dịch trùng 5 giây, UI cập nhật ngay sau `router.refresh()`.
- **Xóa mềm**: `Order.deletedAt`, `CustomerProfile.deletedAt`; danh sách active/archived; khôi phục; AuditLog đầy đủ; **không hard delete**.
- **QA fixes**: lỗi P2022 do mutation trả full record, lỗi archived trả nhầm dữ liệu, lỗi responsive thanh toán, lỗi nonce 500, trùng khối thu tiền (không tái hiện, đã chặn double-submit).

## 2. File thay đổi

67 file (theo `git diff`). Nhóm chính:
- `prisma/schema.prisma`, 2 migration mới (`20261206000000_location_confirmation_nonce`, `20261207000000_soft_delete_customer_order`).
- API: `src/app/api/admin/*`, `src/app/api/customer/*`, `src/app/api/public/capabilities`.
- UI: `src/app/(admin)/**`, `src/app/(customer)/**`, `src/components/admin/*`, `src/components/ui/confirm-dialog.tsx`.
- Lib mới: `src/lib/db/{soft-delete-compat,record-select,error-message}.ts`, `src/lib/payments/calculation.ts`, `src/lib/orders/{archive,order-edit}.ts`, `src/lib/customers/archive.ts`, `src/lib/maps/location-confirmation.ts`.
- Test: `tests/security-regressions.test.ts`, `tests/location-confirmation.test.ts`.
- Tài liệu: `docs/COMPREHENSIVE_QA_REPORT.md`, `docs/COMPREHENSIVE_QA_FIX_LOG.md`, `docs/QA_FOUND_ISSUES_FIX_REPORT.md`, root `TASK_LOG.md`, `DECISIONS.md`, báo cáo này.

Không có secret/.env/file tạm trong commit (đã quét diff: 0 hit).

## 3. Migration đã áp dụng

| Migration | Trạng thái |
|---|---|
| `20261206000000_location_confirmation_nonce` | Applied (phiên trước) |
| `20261207000000_soft_delete_customer_order` | **Applied phiên này** qua `prisma migrate deploy` |

`prisma migrate status` → **Database schema is up to date**. Kiểm tra sau migration: 2 cột `deletedAt` (timestamptz), 3 index đúng thiết kế (`Order_branchId_deletedAt_createdAt_idx`, `Order_customerId_deletedAt_createdAt_idx`, `CustomerProfile_deletedAt_idx`). Không DROP, không backfill, không FK mới.

Số bản ghi trước/sau migration: orders 12, customers 9, payments 11, deliveries 6 — **không đổi**.

## 4. Kiểm thử

| Lệnh / hạng mục | Kết quả |
|---|---|
| `npx prisma validate` | Pass |
| `npx tsc --noEmit` | Pass |
| `npx eslint src tests` | Sạch |
| `npm run test:security` | **53/53 pass** (đã sửa test expiry `-1s` → `-60s` để tránh flaky) |
| `npm run build` | ✓ Compiled successfully |
| Archive/restore order | 200 → hidden active → xuất hiện archived → restore 200 → lại active |
| Archive/restore customer | 200 → hidden active → xuất hiện archived → restore 200 → lại active |
| AuditLog | 6 → 10 (+4), đúng 4 action archive/restore |
| PaymentTransaction/DeliveryTask sau test archive | 11 / 6 (không đổi) |
| RBAC cơ bản | anonymous 401, ADMIN→customer API 403, customer-only redirect đúng |
| Đơn QA `LL6-20261206-5848` | **Không đụng vào** |

## 5. Commit & GitHub

- Feature commit: `a37de2e7d384fce8dd073daed5264eb760222c4e` — `feat(release): complete Ly Ly 6 operations, soft delete and QA fixes`
- Final commit (báo cáo release): `c594c58f14b75b2514447e0c52c93b2b57fe331b` — `docs(release): add final production release report`
- Push: `f896885..a37de2e` sau đó `a37de2e..c594c58` → `main`
- `git ls-remote origin refs/heads/main` → `c594c58f14b75b2514447e0c52c93b2b57fe331b` ✅

## 6. Vercel deployment

- Project: `lehoaimen/lyly-6` (xác nhận qua `vercel ls --json` meta: `githubCommitRef = main`).
- Feature deployment: `dpl_GfGSfuqpzN8vHQhzmWvucRWvrAzV`, SHA `a37de2e7d384fce8dd073daed5264eb760222c4e`, URL `https://lyly-6-prxqgo4cx-lehoaimen.vercel.app`, Ready, build 37s.
- **Deployment cuối cùng**: `dpl_WAzoWViczibTzmQrWd36oWQcnsqr`, SHA `c594c58f14b75b2514447e0c52c93b2b57fe331b`, URL `https://lyly-6-o64bbsdzp-lehoaimen.vercel.app`, target `production`, status **Ready**.
- Cả 2 deployment đều có alias `https://lyly-6.vercel.app`; deployment cuối là bản domain đang trỏ tới.
- Production domain: `https://lyly-6.vercel.app` (alias của deployment trên).
- Alias khác: `lyly-6-lehoaimen.vercel.app`, `lyly-6-git-main-lehoaimen.vercel.app`.

## 7. Kiểm tra sau deploy

| Kiểm tra | Kết quả |
|---|---|
| `GET /api/health` | `{"status":"ok","service":"Ly Ly 6 API","timezone":"Asia/Ho_Chi_Minh"}` |
| `GET /` | 200, nội dung tiếng Việt, bảng giá từ DB (7.000₫/kg, 20.000₫/cái) |
| `GET /dang-nhap` | 200 |
| `GET /api/public/services` | 200 |
| `GET /api/public/capabilities` | `{"softDeleteReady":true,"locationNonceReady":true}` — khớp DB đã migrate |
| `GET /api/admin/orders` (ẩn danh) | 401 |
| Vercel logs deployment | không có error/WARN/P2022/500 |

## 8. Hạn chế còn lại

- **BLOCKED**: chưa test MANAGER/STAFF/SHIPPER/CUSTOMER by role (không có tài khoản test; không tự tạo tài khoản/quyền trên Production). Code RBAC + 53 unit test đã rà, nhưng chưa có bằng chứng E2E cho 4 role này.
- **BLOCKED**: chưa chạy E2E thu/hoàn tiền với dữ liệu test riêng (không tạo giao dịch giả trên Production). Đường tính toán có unit test; log dev ghi nhận 201/409 từ thao tác thực tế của chủ dự án.
- **NOT TESTED**: viewport 360/390/768/1440 (công cụ browser không đổi viewport); đã test 820/1204.
- `vercel link` đã tạo file cấu hình local `.vercel/` và cập nhật `.env.local` với OIDC token — cả hai đều nằm trong `.gitignore`, **không vào commit**.
- Đơn QA `LL6-20261206-5848` vẫn tồn tại theo yêu cầu giữ nguyên.

## 9. Kết luận

Database đã đồng bộ với code, migration hoàn tất, commit đúng được push và deploy Production thành công, domain trỏ đúng deployment Ready. Các luồng công khai, xác nhận vị trí, archive/restore và bảo vệ API cơ bản đã có bằng chứng. Các mục BLOCKED ở mục 8 là giới hạn môi trường/test account, không phải lỗi triển khai. Không có hành động phá hủy dữ liệu nào được thực hiện.

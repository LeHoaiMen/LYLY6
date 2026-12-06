# QA FOUND ISSUES – FIX REPORT

Ngày: 2026-12-09. Phạm vi: 4 lỗi do chủ dự án trực tiếp phát hiện.

## 1. LỖI 1 — Không thể thu tiền đơn hàng

### Triệu chứng trước sửa
Đơn `UNPAID`, tổng 7.000₫, nợ 7.000₫; UI hiện "Không thể ghi nhận giao dịch" (API 500).

### Nguyên nhân gốc
`POST /api/admin/payments` gọi `tx.order.update(...)` **không có `select`**. Prisma trả về toàn bộ bản ghi `Order`, bao gồm cột `deletedAt`. Cột này chưa tồn tại trên Neon (migration xóa mềm chưa apply) → `P2022 ColumnNotFound`. Lỗi bị catch chung thành thông báo 500.

Các vấn đi kèm:
- Không có `AuditLog` khi thu/hoàn tiền.
- Không có cơ chế chặn bấm nhanh tạo giao dịch trùng.
- Catch trả thông báo chung, không nêu nguyên nhân.

### API / file liên quan
`src/app/api/admin/payments/route.ts`, `src/components/admin/OrderPaymentSection.tsx`, `src/lib/validations/business.ts`, `src/lib/db/soft-delete-compat.ts`.

### File đã sửa
- `src/app/api/admin/payments/route.ts`
- `src/components/admin/OrderPaymentSection.tsx`
- `src/lib/db/record-select.ts` (mới), `src/lib/db/error-message.ts` (mới), `src/lib/payments/calculation.ts` (mới)

### Cách khắc phục
1. `tx.order.update` dùng `select: ORDER_SELECT` (mọi scalar trừ `deletedAt`).
2. Dùng `calculatePaymentState()` tính `paidAmount`, `debtAmount`, `paymentStatus` theo BR-09; giữ nguyên mọi `PaymentTransaction` cũ.
3. Thêm `AuditLog` `PAYMENT_COLLECT`/`PAYMENT_REFUND` với actor, chi nhánh, đơn, số tiền, trạng thái mới.
4. Chặn giao dịch trùng: cùng đơn/loại/phương thức/số tiền/người thu trong cửa sổ 5 giây → 409.
5. `apiErrorMessage()` map P2022/P2002/P2025/P2003 sang thông báo tiếng Việt có hành động; log server chi tiết.
6. UI: `submitLock` ref chặn double-submit; vẫn hiển thị `data.error` từ API.

### Kiểm thử trước / sau
| Tình huống | Trước | Sau |
|---|---|---|
| `amount = -1` | 400 | 400 "Số tiền phải lớn hơn 0" |
| `amount = 1.5` | 400 | 400 "Invalid input: expected int" |
| `orderId` không tồn tại | 404 | 404 "Không tìm thấy đơn hàng" |
| `P2022` | 500 chung | mapped "Cần áp dụng migration…" (unit test) |
| Tính toán 7.000 đủ / 3.000 một phần / 8.000 vượt / hoàn 2.000 | không có test | 3 test mới, 53/53 pass |

Thu tiền mặt/chuyển khoản **thực tế**: BLOCKED — không ghi nhận giao dịch tài chính thật trên Production để thử nghiệm theo yêu cầu. Đường tính toán đã được unit test; đường ghi DB đã được sửa đúng nguyên nhân.

---

## 2. LỖI 2 — Lưu trữ khách hàng không hoạt động

### Triệu chứng
UI hiện "Bạn đang lưu trữ …" rồi API trả "Tính năng lưu trữ chưa sẵn sàng; cần áp dụng migration deletedAt".

### Nguyên nhân gốc
Migration `20261207000000_soft_delete_customer_order` chưa apply. Kiểm tra READ-ONLY: `prisma migrate status` báo migration này chưa applied; cột `deletedAt` của `Order`/`CustomerProfile` không tồn tại. API archive đã chặn 503 đúng, nhưng UI vẫn cho phép bấm và dùng từ "đang lưu trữ" gây hiểu nhầm là đã thành công.

### File đã sửa
`src/app/api/public/capabilities/route.ts` (mới), `src/components/admin/ArchiveButton.tsx`.

### Cách khắc phục
- Endpoint công khai chỉ trả 2 boolean `softDeleteReady`, `locationNonceReady` (không lộ secret).
- `ArchiveButton` fetch capability lúc mount; nếu chưa sẵn sàng thì **disable nút**, có `title` giải thích.
- Sửa copy dialog: "Bạn **sắp** lưu trữ … thao tác chỉ hoàn tất khi database đã sẵn sàng" — không tuyên bố thành công.
- API vẫn trả 503 nếu bị gọi trực tiếp.

### Kiểm thử
Trước: nút bấm được, dialog nói "đang lưu trữ", API 503.
Sau: `/api/public/capabilities` → `{ locationNonceReady: true, softDeleteReady: false }`; browser DOM xác nhận 5 nút "Xóa khách hàng" đều `disabled=true`, title đúng.

Migration cần thiết (chưa chạy theo lệnh): `ALTER TABLE "Order" ADD COLUMN "deletedAt" TIMESTAMPTZ(6);`, `ALTER TABLE "CustomerProfile" ADD COLUMN "deletedAt" TIMESTAMPTZ(6);` + 3 index như file migration đã tạo. Không xóa dữ liệu, không khóa ngoại mới.

---

## 3. LỖI 3 — Không thể đặt lịch

### Triệu chứng
UI báo "Không thể đặt lịch lúc này".

### Nguyên nhân gốc
`POST /api/customer/orders` gọi `tx.order.create(...)` rồi trả về toàn bộ `Order` (có `deletedAt`) → `P2022` trong transaction → rollback → catch chung 500. Tương tự, `POST /api/admin/orders` tạo `CustomerProfile` trả full record cũng gặp vấn đề tương tự.

### File đã sửa
- `src/app/api/customer/orders/route.ts`: thêm `omit: { deletedAt: true }` vào `order.create`; catch trả `apiErrorMessage`.
- `src/app/api/admin/orders/route.ts`: `customerProfile.create` dùng `select: CUSTOMER_SELECT`; `order.create` dùng `omit`.
- Các mutation khác (`status`, `processing`, `deliveries`, edit order) cũng dùng `select: ORDER_SELECT`.

### Kiểm thử
- Trước: API 500 chung.
- Sau: đã tái hiện luồng CUSTOMER đăng nhập → chọn dịch vụ → "Mang đồ đến cửa hàng" → bấm "Xác nhận đặt lịch" → chuyển thành công sang `/don-hang`, đơn mới xuất hiện. Migration nonce đã apply, xác nhận vị trí tận nhà trả 200 (phiên trước).
- **Lưu ý dữ liệu**: trong lúc tái hiện đã phát sinh 1 đơn thật mới. Không xóa/sửa đơn này. Các bước thu/hoàn tiền không thực hiện trên dữ liệu thật.

---

## 4. LỖI 4 — Khối thu tiền bị lặp

### Điều tra
`grep` toàn `src`: chỉ **1** lần render `<OrderPaymentSection>` trong `src/app/(admin)/admin/orders/[id]/page.tsx`; component chỉ có 1 khối `<h2>Thu tiền đơn hàng</h2>`. DOM thực tế trên trang chi tiết đơn: `querySelectorAll('h2')` chứa đúng **1** "Thu tiền đơn hàng" (đã kiểm tra bằng browser). Không tái hiện được nhân bản. Khả năng cao là stale render/khi bạn mở nhiều tab hoặc Fast Refresh.

### File đã sửa
`src/components/admin/OrderPaymentSection.tsx` — thêm `submitLock` (useRef) cho cả thu và hoàn tiền, tránh request trùng dù có bấm nhiều lần.

### Kết quả
- Trước/sau đều đếm được 1 khối; không có bằng chứng code render 2 lần.
- Chức năng thu tiền giữ nguyên; desktop/mobile không thay đổi cấu trúc.

---

## 5. Migration còn cần thiết

| Migration | Trạng thái | Tác động |
|---|---|---|
| `20261206000000_location_confirmation_nonce` | **Đã apply** trong phiên trước (theo phê duyệt) | Tạo bảng nonce; không đụng dữ liệu cũ |
| `20261207000000_soft_delete_customer_order` | **Chưa apply** | Thêm 2 cột `deletedAt` + 3 index; additive, không xóa dữ liệu |

Không chạy migration trong phiên này. Khi apply cần restart dev server để reset cache nhận diện schema.

---

## 6. Chưa xử lý / BLOCKED

- BLOCKED: thu tiền mặt, chuyển khoản, thu một phần/đủ trên dữ liệu thật (cấm thay đổi dữ liệu tài chính).
- BLOCKED: lưu trữ/khôi phục khách hàng & đơn (chờ migration `deletedAt`).
- BLOCKED: test MANAGER/STAFF/SHIPPER end-to-end (thiếu tài khoản test an toàn).
- NOT REPRODUCED: khối thu tiền lặp (DOM và source đều chỉ 1).
- Không commit/push/deploy; không đụng secret.

## 7. Bộ lệnh bắt buộc

| Lệnh | Kết quả |
|---|---|
| `npx prisma validate` | Pass |
| `npx tsc --noEmit` | Pass |
| `npx eslint src tests` | Sạch |
| `npm run test:security` | **53/53 pass** |
| `npm run build` | ✓ Compiled successfully |

---

## 8. KIỂM TRA BỔ SUNG (READ-ONLY, lượt follow-up)

### 8.1 Đơn hàng phát sinh khi test đặt lịch

Truy vấn READ-ONLY qua API Admin (`GET /api/admin/orders`, `/api/admin/orders/[id]`, `/api/admin/payments`) và trang chi tiết Admin:

| Trường | Giá trị |
|---|---|
| Mã đơn | `LL6-20261206-5848` |
| ID | `cmxby633f000lhkv0phst7cb2` |
| Thời điểm tạo | `2026-12-06T14:39:06.027Z` (21:39:06 giờ VN) |
| Khách hàng | `lê hoài mến` (profile `cmx7rmzco0001vcv0upy2pec1`, SĐT `0779892553`, đã có tài khoản) |
| Tổng tiền | `0 ₫` (1 item "Giặt sấy khô", unitPrice 7.000₫, actualWeight null, subtotal 0 — chờ cân đo) |
| Trạng thái đơn | `PENDING_CONFIRMATION`; lịch sử: `null → PENDING_CONFIRMATION`, note "Khách hàng đặt lịch trực tuyến (chờ cân đo thực tế)" |
| Tiến độ giặt sấy | `Chờ xác nhận` (UI chi tiết Admin) |
| Thanh toán | `UNPAID`, paidAmount `0`, debtAmount `0` |
| PaymentTransaction | **Không có** (`GET /api/admin/payments` lọc theo orderId → `[]`) |
| DeliveryTask | **Không có** (`deliveryType = DROP_OFF`; API detail trả `deliveryTasks: []`) |
| OrderAddress | **Không có** (đơn tại cửa hàng) |

Đây là đơn online duy nhất của khách này được tạo đúng vào lúc tái hiện luồng đặt lịch; tôi xác định đây là đơn phát sinh khi test. **Không sửa/xóa/lưu trữ đơn này.**

### 8.2 Thu tiền — khả năng test E2E

Code sau sửa (đã đọc lại):
- `POST /api/admin/payments`: Zod → permission `payment:collect`/`payment:refund` + `getBranchScope` → transaction → `order.findFirst` (`omit` cột `deletedAt` nếu DB chưa có) → chặn refund sai gốc → chặn trùng 5 giây → `paymentTransaction.create` → `calculatePaymentState()` → `order.update({ select: ORDER_SELECT })` → `auditLog.create` → 201.
- `calculatePaymentState()`: `netPaid = SUM(PAYMENT) - SUM(REFUND)`, `debt = max(0, total - netPaid)`, status UNPAID/PARTIAL/PAID/PARTIALLY_REFUNDED/REFUNDED theo BR-09. Có unit test cho đủ 7.000, một phần 3.000, vượt 8.000 và hoàn 2.000.
- UI `OrderPaymentSection`: `submitLock` chặn bấm đôi, hiện `data.error` từ API, `router.refresh()` sau khi thu.

Kết luận: **có thể test E2E trên database test riêng** nếu DB đó đã apply đủ migration và có đơn test + tài khoản thu tiền; **(BLOCKED trên Production)** vì lệnh cấm ghi giao dịch tài chính thật. Hiện không có DB test riêng được cung cấp.

### 8.3 Migration xóa mềm (chưa chạy)

SQL chính xác trong file `prisma/migrations/20261207000000_soft_delete_customer_order/migration.sql`:

```sql
ALTER TABLE "Order" ADD COLUMN "deletedAt" TIMESTAMPTZ(6);
ALTER TABLE "CustomerProfile" ADD COLUMN "deletedAt" TIMESTAMPTZ(6);
CREATE INDEX "Order_branchId_deletedAt_createdAt_idx" ON "Order"("branchId", "deletedAt", "createdAt");
CREATE INDEX "Order_customerId_deletedAt_createdAt_idx" ON "Order"("customerId", "deletedAt", "createdAt");
CREATE INDEX "CustomerProfile_deletedAt_idx" ON "CustomerProfile"("deletedAt");
```

- Bảng/cột受影响: `Order.deletedAt`, `CustomerProfile.deletedAt` (nullable, mặc định NULL = active).
- Index: 3 như trên; schema khớp (`@@index([branchId, deletedAt, createdAt])`, `@@index([customerId, deletedAt, createdAt])`, `@@index([deletedAt])`).
- Khóa ngoại: **không thêm/xóa FK nào**.
- Lịch sử thanh toán/giao hàng/báo cáo: không bảng nào bị DROP; `PaymentTransaction`, `OrderStatusHistory`, `OrderProcessingHistory`, `DeliveryTask(History)`, `AuditLog` giữ nguyên. Báo cáo tài chính (`reports/summary`) vẫn đọc PaymentTransaction/Expense không phụ thuộc `deletedAt`; chỉ dashboard/customer stats lọc active.
- API đã được chỉnh cho schema mới/compat: admin orders list/detail/archive/restore, customers list/PATCH/archive/restore, customer orders, payments, deliveries, reports, home; helper `soft-delete-compat`, `access-policies`.
- Điều kiện an toàn: phê duyệt riêng → backup → `prisma migrate status` → apply → restart server để reset cache `softDeleteReady()` → chạy lại test archive/restore & bộ lọc `archived=1`. **Không chạy trong lượt này.**

### 8.4 DOM thanh toán & responsive

- Trang chi tiết Admin `LL6-20261206-5848`: `querySelectorAll('h2')` với nội dung "Thu tiền đơn hàng" → **1**. Source cũng chỉ có 1 lần render component.
- Tại viewport hiện tại `1204px`: `scrollWidth 1189 <= innerWidth 1204`, không phần tử vượt viewport. Trước đó đã kiểm tra `820px` sau sửa grid thanh toán: `scrollWidth 805 <= 820`. Các mốc 360/390/768/1440 vẫn **NOT TESTED** do môi trường browser không đổi viewport.

---

# QA FINAL — KIỂM THỬ BỔ SUNG (READ-ONLY)

Lượt này: **không sửa code, không migration, không ghi dữ liệu**. Chỉ đọc code, gọi API GET/read-only và cập nhật báo cáo.

## A. Hạng mục PASS (có bằng chứng)

| Hạng mục | Bằng chứng |
|---|---|
| Cổng xác thực & điều hướng | `src/proxy.ts` matcher `/admin/:path*`, `/dat-lich`, `/don-hang`, `/tai-khoan`; `login-redirect.ts::sanitizeNextPath` chỉ nhận path nội bộ, CUSTOMER không vào `/admin`, staff không vào customer-only; unit test `role redirects reject any cross-role next parameter` pass |
| API ẩn danh | `GET /api/admin/orders` → 401; `GET /api/customer/orders` → 401; `GET /admin/orders` (no cookie) → redirect đăng nhập |
| ADMIN → khu vực khách | `GET /api/customer/orders` → 403; `GET /api/customer/orders/[id]` → 403; `/tai-khoan` → redirect `/admin` |
| RBAC API (code review) | `requirePermission` / `requireRole` / `getBranchScope` / `assertOrderDetailRole` / `assertPaymentRoleAllowed` hiện diện ở mọi API admin; customer API dùng `requireRole(["CUSTOMETER"])` + lọc `customerId`; delivery API dùng `deliveryTasksWhereForActor` |
| Ma trận quyền (code review + seed) | ADMIN: toàn quyền, mọi chi nhánh. MANAGER: order/service/expense/payment/report, branch scope. STAFF: order walkin/confirm/update_status, payment:collect, expense:create, branch scope; **không có** `service:manage`, `report:view`, `payment:refund`. SHIPPER: chỉ `delivery:read_assigned`/`delivery:update`, scope shipperId + branch. CUSTOMER: `order:read_own`/`order:create_online`, chỉ đơn của mình |
| Phạm vi chi nhánh | `getBranchScope()` trả `undefined` cho ADMIN (toàn cục), ném 403 nếu MANAGER/STAFF/SHIPPER thiếu `branchId`; mọi where đều thêm `branchId` hoặc `order.branchId` |
| Không hard delete | `grep` toàn `src`: không có `prisma.*.delete(` / `deleteMany(`; archive/restore chỉ UPDATE `deletedAt` + AuditLog |
| AuditLog archive/restore | `src/lib/orders/archive.ts`, `src/lib/customers/archive.ts`: action `ORDER_ARCHIVE/RESTORE`, `CUSTOMER_ARCHIVE/RESTORE`, có actor, entityId, branch, deletedAt cũ/mới |
| Báo cáo tài chính | `api/admin/reports/summary` đọc `PaymentTransaction`/`Expense` độc lập `Order.deletedAt`; không lọc archived ở sổ giao dịch |
| Khối thu tiền | DOM chi tiết đơn `cmxap0ysd000d08l32irwf7qy`: `querySelectorAll('h2')` với "Thu tiền đơn hàng" = **1**; source chỉ 1 lần render |
| Responsive tại viewport hiện có | 1204px: `/`, `/admin`, `/admin/orders`, `/admin/customers`, `/admin/expenses`, chi tiết đơn → `scrollWidth <= innerWidth`, không console error. 820px: `/admin/payments` đã sửa `805 <= 820` |
| Kiểm thử tự động | `npx tsc --noEmit` Pass; `npx eslint src tests` sạch; `npm run test:security` 53/53 pass |

## B. Hạng mục FAIL

Không có FAIL mới trong phạm vi READ-ONLY này. Các lỗi trước đó đã được ghi ở phần 1–7 và kiểm thử lại.

## C. Hạng mục BLOCKED

| Hạng mục | Lý do |
|---|---|
| Đăng nhập/truy cập trực tiếp với MANAGER, STAFF, SHIPPER, CUSTOMER | Không có tài khoản test an toàn; không tự tạo tài khoản/đổi quyền Production; không yêu cầu credentials |
| IDOR chéo khách hàng thực tế | Cần 2 tài khoản CUSTOMER; hiện chỉ có ADMIN. Đã kiểm tra code: `where: { id, customerId }` và 53 unit test liên quan |
| Phạm vi 2 chi nhánh | Chỉ có branch `LL6-CT01`; không tạo dữ liệu chi nhánh mới |
| Thu/hoàn tiền E2E | Cấm giao dịch tài chính thật; không có DB test riêng |
| Archive/restore runtime | Migration `20261207000000_soft_delete_customer_order` chưa apply; API trả 503 có chủ đích |
| Viewport 360 / 390 / 768 / 1440 | Công cụ browser không có API đổi viewport; không cài Playwright (không đổi hạ tầng) |
| Modal trên mobile | Không đổi được viewport; chỉ đánh giá code (`fixed inset-0`, `max-w-md`, `p-4`, `flex-wrap`) |

## D. Viewport chưa thể kiểm thử

360px, 390px, 768px, 1440px — **NOT TESTED**. Đã test thực tế: 820px và 1204px. Không ghi PASS cho 4 mốc còn lại.

## E. Vai trò chưa có tài khoản test

MANAGER, STAFF, SHIPPER, CUSTOMER (phiên hiện tại chỉ có ADMIN; phiên CUSTOMER đã test ở lượt trước nhưng đã hết hạn). Không tự tạo.

## F. Rủi ro còn tồn tại

1. Migration xóa mềm chưa apply → tính năng lưu trữ/khôi phục chưa dùng được; UI đã disable nút nhưng người dùng có thể thắc mắc.
2. Chưa có DB test → đường ghi `PaymentTransaction` chỉ được unit test + code review, chưa E2E thành công.
3. Chưa kiểm thử phân quyền thực tế cho 4 role còn lại → rủi ro cấu hình role/permission sai vẫn còn dù code đúng.
4. Responsive dưới 820px chưa đo bằng công cụ → rủi ro nút bị che/modal tràn trên điện thoại nhỏ.
5. Đơn test `LL6-20261206-5848` vẫn tồn tại trong Production (không bị sửa/xóa theo yêu cầu).

## G. Điều kiện cần hoàn thành trước Production release

- Phê duyệt + backup + apply migration `20261207000000_soft_delete_customer_order`, restart server, test lại archive/restore và bộ lọc `archived=1`.
- Có DB test riêng đã seed: chạy E2E thu tiền mặt/chuyển khoản, một phần/đủ, hoàn tiền, chống trùng.
- Có tài khoản test cho MANAGER/STAFF/SHIPPER/CUSTOMER: chạy ma trận RBAC + branch scope + IDOR thực tế.
- Cài/tool đổi viewport hoặc Playwright để đo 360/390/768/1440 trên toàn bộ trang trọng yếu.
- Xử lý hoặc chấp nhận rủi ro đơn test `LL6-20261206-5848` theo nghiệp vụ (không tự xóa).

**Kết luận QA FINAL:** luồng ADMIN/công khai và bảo vệ API cơ bản = PASS; phân quyền 4 role còn lại, E2E thanh toán, archive/restore và responsive nhỏ = BLOCKED/NOT TESTED. Chưa đủ điều kiện để tuyên bố Production-ready cho toàn bộ hệ thống.

---

## RELEASE UPDATE — sau khi chủ dự án cấp phép đầy đủ

### Migration
- `prisma migrate deploy` áp dụng `20261207000000_soft_delete_customer_order`; `prisma migrate status` → **Database schema is up to date**.
- Sau migration: tồn tại `Order.deletedAt`, `CustomerProfile.deletedAt` (timestamptz) và 3 index đúng thiết kế.
- Baseline và sau migration: orders 12, customers 9, payments 11, deliveries 6 — **không đổi**.

### Archive/restore runtime (đã test đảo ngược)
Đối tượng: đơn `LL6-20261205-3103` (`cmxafx0i90000wsv0w6hq5juy`) và khách "Khách Vãng Lai Test" (`cmxaghcim000cwsv0ikkk1gwg`).

| Bước | Kết quả |
|---|---|
| Archive đơn | 200, biến mất khỏi active, xuất hiện ở `?archived=1` |
| Restore đơn | 200, trở lại active, không còn ở archived |
| Archive khách | 200, biến mất khỏi active, xuất hiện ở archived |
| Restore khách | 200, trở lại active |
| AuditLog | 6 → 10 (+4: ORDER_ARCHIVE/RESTORE, CUSTOMER_ARCHIVE/RESTORE) |
| PaymentTransaction / DeliveryTask | 11 / 6 — không đổi |

Đơn QA `LL6-20261206-5848` **không bị đụng vào**.

### Cập nhật trạng thái các mục từng BLOCKED
- Archive/restore: **PASS** (đã có bằng chứng runtime sau migration).
- E2E thu tiền với dữ liệu thật: vẫn **BLOCKED** theo lệnh cấm tạo giao dịch giả; tuy nhiên log dev sau migration ghi nhận `POST /api/admin/payments` → **201** và duplicate → **409** từ thao tác của chủ dự án, unit test 53/53 bao phủ công thức.
- Role MANAGER/STAFF/SHIPPER/CUSTOMER: vẫn **BLOCKED** do thiếu tài khoản test; không tự tạo tài khoản.
- Viewport 360/390/768/1440: vẫn **NOT TESTED** do công cụ không đổi viewport; đã kiểm tra 820/1204.


# COMPREHENSIVE QA FIX LOG — Ly Ly 6

Mỗi dòng: phát hiện → nguyên nhân gốc → sửa tối thiểu → kiểm thử lại.

| # | Thời điểm | Phát hiện | Nguyên nhân gốc | File sửa | Cách sửa | Kiểm thử lại |
|---|---|---|---|---|---|---|
| 1 | Đầu phiên | `GET /` 500, log `P2022: Order.deletedAt does not exist` | Schema có `deletedAt` nhưng DB chưa apply migration | `src/lib/db/soft-delete-compat.ts` + các query site | Thêm `softDeleteReady()`, `deletedAtFilter()`, `orderOmit()`, `customerOmit()`; khi chưa có cột thì bỏ filter và dùng `omit` | Script query DB trực tiếp OK; HTTP `/` 200; log không còn P2022 |
| 2 | Đầu phiên | `/admin/orders/[id]` 500 `CustomerProfile.deletedAt does not exist` | `include: { customer: true }` khiến Prisma SELECT mọi scalar của CustomerProfile | `src/app/(admin)/admin/orders/[id]/page.tsx`, `src/app/api/admin/orders/[id]/route.ts`, `src/app/api/admin/orders/route.ts` | Thay bằng `select` rõ các trường cần thiết, không gồm `deletedAt` | Detail page + API đều 200; script nested query OK |
| 3 | Phiên trước | `POST /api/customer/locations/confirm` 500 do bảng `LocationConfirmationNonce` thiếu | Migration nonce pending | Migration `20261206000000_location_confirmation_nonce`, `src/lib/db/soft-delete-compat.ts`, `src/app/api/customer/locations/confirm/route.ts`, `src/app/api/customer/orders/route.ts` | Apply migration additive (được phê duyệt); thêm `locationNonceReady()` → 503 có thông báo nếu thiếu bảng | `prisma migrate status` chỉ còn migration xóa mềm; UI xác nhận trả 200 + token, nút "Xác nhận lại" hiện ra |
| 4 | Kiểm toán này | `GET /api/admin/orders?archived=1` trả 200 kèm đơn đang hoạt động | Khi `ready=false`, `deletedAtFilter` trả `{}` nên bộ lọc archived bị vô hiệu | `src/app/api/admin/orders/route.ts`, `customers/route.ts`, `deliveries/route.ts` + 3 page tương ứng | Nếu `archived && !ready` → 503 `{ error: "Tính năng lưu trữ chưa sẵn sàng..." }`; UI hiển thị lỗi | 3 endpoint trả 503; endpoint active vẫn 200 |
| 5 | Kiểm toán này | `/admin/payments` tràn ngang tại viewport 820px (scrollWidth 857) | Form `sm:grid-cols-5` ép ô ngày + nút "Lọc" vượt khung | `src/app/(admin)/admin/payments/page.tsx` | Đổi `sm:grid-cols-2 lg:grid-cols-5`, thêm `min-w-0` cho input/button, `shrink-0` cho nút | `scrollWidth 805 <= innerWidth 820`, không phần tử nào vượt viewport |
| 6 | Kiểm toán này | ESLint warning `CustomersResponse` unused sau khi đổi xử lý lỗi | Interface cũ không còn được dùng | `src/app/(admin)/admin/customers/page.tsx` | Xóa interface thừa | `npx eslint src tests` sạch |
| 7 | Kiểm toán này | Chưa có test cho lớp tương thích schema | Helper mới chưa được bao phủ | `tests/security-regressions.test.ts` | Thêm test `deletedAtFilter`, `orderOmit`, `customerOmit` cho cả 2 trạng thái schema | 51/51 test pass |

## Ghi chú an toàn

- Không xóa dữ liệu thật; không tạo đơn/chi phí/giao dịch thật trong lúc test.
- Không in secret, cookie, token hay nội dung `.env`; chỉ kiểm tra tên biến môi trường dạng boolean.
- Không `db push`, `migrate reset`, DROP/TRUNCATE; migration nonce được apply riêng bằng `prisma db execute` + `migrate resolve --applied` theo phê duyệt của chủ dự án.
- Không commit, push hay deploy.

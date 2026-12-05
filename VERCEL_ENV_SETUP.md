# Cấu hình Environment Variables cho Vercel – Ly Ly 6

Tài liệu này được lập từ việc kiểm tra trực tiếp source code tại `D:\Projects\LyLy6`, không dùng danh sách phỏng đoán.

- Vercel project: `lyly-6`
- Repository: `LeHoaiMen/LYLY6`
- Thời điểm kiểm tra: 2026-12-05
- Trạng thái Vercel: `No Environment Variables Added`

> **Tuyệt đối không dán giá trị thật của `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET` hoặc mật khẩu vào tài liệu, chat, commit hay GitHub.**

---

## 1. Kết quả kiểm tra source code

### 1.1. Biến môi trường thực sự được code sử dụng

| Biến | Nơi đọc | Mục đích thực tế |
|---|---|---|
| `DATABASE_URL` | `src/lib/db/prisma.ts` (dòng 25) | Chuỗi kết nối PostgreSQL cho PrismaPg adapter khi ứng dụng chạy |
| `AUTH_SECRET` | `src/lib/auth/session.ts` (dòng 14) | Ký và xác minh JWT session (cookie `lyly6_session`) |
| `DIRECT_URL` | `prisma.config.ts` (dòng 17), `prisma/seed-admin.ts` (dòng 13, 21), `prisma/seed-business.ts` (dòng 12) | Prisma CLI / migrate / seed dùng kết nối trực tiếp; fallback sang `DATABASE_URL` nếu không có |
| `BOOTSTRAP_ADMIN_PASSWORD` | `prisma/seed-admin.ts` (dòng 19) | Chỉ dùng khi chạy seed tạo tài khoản ADMIN đầu tiên |
| `NODE_ENV` | `src/lib/db/prisma.ts`, `src/lib/auth/session.ts`, `prisma/seed-admin.ts` | Next.js/Vercel tự đặt; không cần khai báo thủ công |

### 1.2. Biến có trong `.env.example` nhưng **hiện không được code đọc**

- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_APP_NAME`

Hai biến này chỉ xuất hiện trong `.env.example` và tài liệu, không có file `.ts/.tsx` nào đọc. Có thể bỏ trống hoặc thêm sau này; không ảnh hưởng build/runtime hiện tại.

### 1.3. Biến có trong `.env.local` nhưng **không được code đọc**

- `BOOTSTRAP_ADMIN_PHONE`

Chỉ tên biến xuất hiện trong tài liệu cũ; `prisma/seed-admin.ts` hiện tạo tài khoản `admin` (username), không dùng số điện thoại. Không cần nhập vào Vercel.

### 1.4. API key bản đồ

**Không cần API key bản đồ.**

- `src/lib/map-config.ts` dùng tile OpenStreetMap: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`.
- `src/components/customer/OsmMapPicker.tsx` và `src/components/maps/ReadOnlyLocationMap.tsx` dùng MapLibre với cấu hình OSM ở trên.
- Không có route `/api/maps/*`.
- Không có `GOONG_REST_API_KEY`, `NEXT_PUBLIC_GOONG_MAPTILES_KEY`, Mapbox hay Google Maps key trong code hiện tại. Các tên này chỉ xuất hiện trong tài liệu kế hoạch cũ.

### 1.5. Các biến không cần khai báo

- `NODE_ENV`: Vercel tự đặt (`production` cho Production, `production` cho Preview build).
- `VERCEL_URL`, `PORT`: Vercel tự cung cấp; code không đọc.
- `BOOTSTRAP_ADMIN_PHONE`: không dùng.
- `GOONG_REST_API_KEY`, `NEXT_PUBLIC_GOONG_MAPTILES_KEY`: không dùng.

---

## 2. Danh sách biến cần nhập vào Vercel

### 2.1. `DATABASE_URL` — BẮT BUỘC

| Thuộc tính | Giá trị |
|---|---|
| Bắt buộc | **Có** — ứng dụng không kết nối được database nếu thiếu |
| Chức năng | Chuỗi kết nối PostgreSQL cho Prisma Client + `@prisma/adapter-pg` khi runtime |
| Môi trường | **Production**, **Preview**, **Development** (nếu dùng Vercel CLI/`vercel dev`) |
| Secret | **Có** |
| Nguồn | Neon Console → Project → **Connect** → chọn **Connection pooling** → copy chuỗi |
| Dạng | Pooled connection; host có `-pooler` |
| Ví dụ định dạng (placeholder) | `postgresql://USER:PASSWORD@EP-HOST-pooler.REGION.aws.neon.tech/neondb?sslmode=require` |

Lưu ý:
- Code tự đổi `sslmode=require` / `prefer` / `verify-ca` thành `verify-full`; giữ nguyên các tham số Neon cung cấp.
- Không dùng URL direct cho biến này nếu muốn tận dụng connection pooling của Neon.
- Nếu mật khẩu có ký tự đặc biệt, dùng đúng chuỗi Neon cung cấp (đã URL-encode) thay vì tự ghép.

### 2.2. `DIRECT_URL` — BẮT BUỘC CHO MIGRATE/SEED, KHUYẾN NGHỊ ĐẶT

| Thuộc tính | Giá trị |
|---|---|
| Bắt buộc | **Bắt buộc nếu chạy Prisma Migrate / seed**; runtime Next.js không đọc trực tiếp |
| Chức năng | Kết nối trực tiếp (không qua pooler) cho Prisma CLI, migrate và seed |
| Môi trường | **Production**, **Preview**, **Development** (nếu chạy migrate/seed ở môi trường đó) |
| Secret | **Có** |
| Nguồn | Neon Console → Project → **Connect** → tắt **Connection pooling** → copy chuỗi |
| Dạng | Direct connection; host **không** có `-pooler` |
| Ví dụ định dạng (placeholder) | `postgresql://USER:PASSWORD@EP-HOST.REGION.aws.neon.tech/neondb?sslmode=require` |

Lưu ý:
- `prisma.config.ts` dùng `DIRECT_URL ?? DATABASE_URL`. Nếu thiếu `DIRECT_URL`, Prisma CLI sẽ dùng URL pooled, thường không phù hợp cho migrate.
- Vercel build hiện **không chạy migration**; biến này chủ yếu phục vụ thao tác migrate/seed có kiểm soát.
- Không chạy `prisma migrate deploy`, `db push` hoặc seed production trong quá trình cấu hình env nếu chưa có kế hoạch rõ ràng.

### 2.3. `AUTH_SECRET` — BẮT BUỘC

| Thuộc tính | Giá trị |
|---|---|
| Bắt buộc | **Có** — thiếu hoặc ngắn hơn 16 ký tự sẽ lỗi khi đăng nhập/tạo session |
| Chức năng | Khóa bí mật HS256 để ký/xác minh JWT session trong cookie HTTP-only |
| Môi trường | **Production**, **Preview**, **Development** |
| Secret | **Có** — không được lộ, không đặt tiền tố `NEXT_PUBLIC_` |
| Nguồn | Tự sinh bằng CSPRNG, tối thiểu 32 byte ngẫu nhiên |
| Ví dụ định dạng | Chuỗi base64/hex ngẫu nhiên, không dùng mật khẩu người dùng |

Cách sinh an toàn (chạy trên máy, **không dán kết quả vào chat**):

```bash
# Git Bash / WSL / macOS / Linux
openssl rand -base64 32
```

```powershell
# PowerShell (Node.js đã cài)
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Lưu ý:
- Dùng **cùng một `AUTH_SECRET`** cho các deployment Production với nhau để session không bị mất khi redeploy.
- Preview nên dùng secret riêng; session Preview sẽ không dùng chung với Production.
- Đổi `AUTH_SECRET` sẽ làm **toàn bộ session cũ hết hiệu lực** — người dùng phải đăng nhập lại.
- Không tái sử dụng mật khẩu admin hay mật khẩu database làm `AUTH_SECRET`.

### 2.4. `NEXT_PUBLIC_APP_URL` — TÙY CHỌN (hiện chưa dùng)

| Thuộc tính | Giá trị |
|---|---|
| Bắt buộc | **Không** — không có file source nào đọc biến này |
| Chức năng dự kiến | URL công khai của ứng dụng (metadata, link tuyệt đối) |
| Môi trường | Production / Preview / Development nếu muốn chuẩn bị sẵn |
| Secret | **Không** — sẽ lộ ra browser nếu được dùng |
| Nguồn | Domain Vercel hoặc domain riêng, ví dụ `https://lyly-6.vercel.app` |

Chỉ thêm nếu muốn chuẩn hóa cấu hình về sau. Hiện tại không ảnh hưởng chức năng.

### 2.5. `NEXT_PUBLIC_APP_NAME` — TÙY CHỌN (hiện chưa dùng)

| Thuộc tính | Giá trị |
|---|---|
| Bắt buộc | **Không** |
| Chức năng dự kiến | Tên hiển thị ứng dụng |
| Môi trường | Production / Preview / Development nếu cần |
| Secret | **Không** |
| Nguồn | `Ly Ly 6` |

### 2.6. `BOOTSTRAP_ADMIN_PASSWORD` — CHỈ DÙNG KHI SEED ADMIN

| Thuộc tính | Giá trị |
|---|---|
| Bắt buộc | **Không** cho runtime/build; **bắt buộc nếu chạy `npm run db:seed:admin`** trên môi trường production/không phải local |
| Chức năng | Mật khẩu ban đầu cho tài khoản ADMIN đầu tiên |
| Môi trường | Chỉ Production/Development tạm thời khi seed; **không cần** cho Preview runtime |
| Secret | **Có** |
| Nguồn | Tự đặt mật khẩu mạnh, lưu trong password manager |

Lưu ý:
- `prisma/bootstrap-admin-password.ts` chỉ cho phép mặc định `admin123` khi `NODE_ENV=development` **và** database là localhost. Trên Vercel (`NODE_ENV=production`) hoặc database Neon, bắt buộc phải có biến này nếu chạy seed.
- Nếu thêm biến chỉ để seed, nên **xóa khỏi Vercel sau khi seed xong** để giảm bề mặt rủi ro.
- Không đổi mật khẩu admin hiện có trong tác vụ này.

### 2.7. Không cần nhập

| Biến | Lý do |
|---|---|
| `BOOTSTRAP_ADMIN_PHONE` | Không có source code nào đọc; seed dùng username `admin` |
| `GOONG_REST_API_KEY` | Không dùng; bản đồ hiện tại là OSM không cần key |
| `NEXT_PUBLIC_GOONG_MAPTILES_KEY` | Không dùng |
| `NODE_ENV` | Vercel tự đặt |
| `PORT`, `VERCEL_URL` | Vercel tự cung cấp; code không đọc |

---

## 3. Bảng tổng hợp theo môi trường

| Biến | Production | Preview | Development (Vercel CLI) | Secret |
|---|---|---|---|---|
| `DATABASE_URL` | Bắt buộc | Bắt buộc | Khuyến nghị | Có |
| `DIRECT_URL` | Bắt buộc cho migrate/seed | Bắt buộc cho migrate/seed | Khuyến nghị | Có |
| `AUTH_SECRET` | Bắt buộc | Bắt buộc | Khuyến nghị | Có |
| `NEXT_PUBLIC_APP_URL` | Tùy chọn | Tùy chọn | Tùy chọn | Không |
| `NEXT_PUBLIC_APP_NAME` | Tùy chọn | Tùy chọn | Tùy chọn | Không |
| `BOOTSTRAP_ADMIN_PASSWORD` | Chỉ khi seed admin | Không cần | Chỉ khi seed local/DEV | Có |

Khuyến nghị mạnh:
- **Production** dùng database Neon production.
- **Preview** nên dùng một **Neon branch riêng** (hoặc database riêng). Nếu dùng chung database production, mọi thao tác admin trên Preview có thể sửa dữ liệu thật.
- **Development** trên máy đang dùng `.env.local` với `next dev`; Vercel Development env chỉ áp dụng cho `vercel dev`/`vercel env pull`.

---

## 4. Hướng dẫn lấy giá trị trên Neon

1. Đăng nhập [Neon Console](https://console.neon.tech/) → chọn project của Ly Ly 6.
2. Chọn đúng **branch**, **database** (`neondb`) và **role** đang dùng.
3. Bấm **Connect**.
4. Lấy **pooled connection string**:
   - Bật **Connection pooling**.
   - Host phải có dạng `...-pooler...`.
   - Dùng cho `DATABASE_URL`.
5. Lấy **direct connection string**:
   - Tắt **Connection pooling**.
   - Host **không** có `-pooler`.
   - Dùng cho `DIRECT_URL`.
6. Kiểm tra chuỗi có `sslmode=require` (Neon thường thêm sẵn). Không tự bỏ tham số SSL.
7. Dán trực tiếp vào Vercel → Settings → Environment Variables. Không dán vào chat, tài liệu hay commit.

### Kiểm tra kết nối an toàn (không migrate, không ghi dữ liệu)

Cách 1 — Neon SQL Editor (khuyến nghị):

```sql
SELECT 1;
```

Cách 2 — sau khi deploy, gọi endpoint chỉ đọc:

```text
GET https://<domain-của-bạn>/api/public/services
```

- Trả về JSON danh sách dịch vụ: database kết nối OK.
- Trả về lỗi 500: kiểm tra `DATABASE_URL` trong Vercel và trạng thái project Neon.
- Không dùng lệnh migrate/db push chỉ để test kết nối.

Cách 3 — kiểm tra schema cục bộ (không kết nối DB):

```bash
npx prisma validate
```

---

## 5. Cách nhập vào Vercel

1. Mở Vercel → project **lyly-6** → **Settings** → **Environment Variables**.
2. Với từng biến:
   - Nhập **Key** chính xác (phân biệt hoa/thường).
   - Nhập **Value** lấy từ nguồn tương ứng.
   - Chọn môi trường: **Production**, **Preview**, **Development** theo bảng trên.
   - Bật **Sensitive** cho `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `BOOTSTRAP_ADMIN_PASSWORD` (nếu dùng).
3. Bấm **Save**.
4. Lặp lại cho các biến còn lại.
5. Không thêm biến có tiền tố `NEXT_PUBLIC_` cho dữ liệu bí mật.

Thứ tự khuyến nghị:
1. `DATABASE_URL`
2. `DIRECT_URL`
3. `AUTH_SECRET`
4. (Tùy chọn) `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`
5. (Chỉ khi seed) `BOOTSTRAP_ADMIN_PASSWORD`

---

## 6. Redeploy sau khi thêm biến

Environment Variables chỉ có hiệu lực ở deployment mới:

1. Vercel → project **lyly-6** → tab **Deployments**.
2. Chọn deployment mới nhất của nhánh `main`.
3. Menu `...` → **Redeploy**.
4. Nếu nghi ngờ cache cũ, bỏ chọn **Use existing Build Cache**.
5. Theo dõi log, cần thấy:
   - `prisma generate`
   - `next build`
   - Build thành công, không còn lỗi `PrismaClient`, `PaymentStatus`, `RoundingRule`.
6. Kiểm tra sau deploy:
   - `GET /api/health` → `{"status":"ok",...}`
   - `GET /api/public/services` → dữ liệu dịch vụ (xác nhận DB)
   - Đăng nhập admin/khách nếu cần kiểm tra session.

Lưu ý:
- Thêm/sửa env không tự redeploy deployment cũ.
- `NEXT_PUBLIC_*` được nhúng vào bundle lúc build; phải redeploy sau khi đổi.
- Đổi `AUTH_SECRET` làm session cũ mất hiệu lực.

---

## 7. Bảo mật và những việc không được làm

- Không commit `.env.local`, `.env.production` hoặc bất kỳ file chứa secret.
- Không đưa `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, mật khẩu admin vào GitHub, chat, screenshot hay tài liệu.
- Không đặt secret trong biến `NEXT_PUBLIC_*`.
- Không chạy migration production, `prisma db push`, reset database hoặc seed production nếu chưa được duyệt.
- Không đổi mật khẩu admin hiện có trong tác vụ này.
- Nếu nghi ngờ lộ secret: đổi mật khẩu role Neon, rotate `AUTH_SECRET`, cập nhật Vercel và redeploy.
- File `hinh/vercel-recovery-codes-*.txt` (nếu còn) là mã khôi phục tài khoản Vercel — đã được `.gitignore` chặn; nên chuyển vào password manager và không commit.

---

## 8. Checklist hoàn tất

- [ ] Đã lấy `DATABASE_URL` pooled từ Neon.
- [ ] Đã lấy `DIRECT_URL` direct từ Neon.
- [ ] Đã sinh `AUTH_SECRET` ngẫu nhiên ≥ 32 byte.
- [ ] Đã nhập 3 biến bắt buộc vào Vercel cho **Production**.
- [ ] Đã chọn **Preview** dùng Neon branch riêng (khuyến nghị) hoặc xác nhận dùng chung DB.
- [ ] Đã bật **Sensitive** cho các biến bí mật.
- [ ] Đã Redeploy và build thành công.
- [ ] `/api/health` trả về OK.
- [ ] `/api/public/services` trả về dữ liệu (DB kết nối OK).
- [ ] Không có secret nào bị commit hoặc gửi lên GitHub.

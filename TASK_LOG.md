# TASK_LOG.md – NHẬT KÝ CÔNG VIỆC DỰ ÁN LY LY 6

## Release final — hoàn tất nâng cấp, migration và triển khai
- **Trạng thái**: Migration áp dụng xong; archive/restore đã test đảo ngược; commit/push/deploy thực hiện ở cuối phiên.
- **Migration đã apply**: `20261206000000_location_confirmation_nonce`, `20261207000000_soft_delete_customer_order`. `prisma migrate status`: database up to date.
- **Xác minh sau migration**: 2 cột `deletedAt`, 3 index đúng thiết kế; số đơn/khách/giao dịch/giao nhận không đổi (12/9/11/6); AuditLog tăng 6 → 10 sau 4 thao tác archive/restore thử nghiệm (đã khôi phục).
- **Luồng tận nhà**: gộp thành 1 địa chỉ, 1 lần xác nhận; backend tạo 2 `OrderAddress` từ 1 token/nonce; UI chỉ còn 1 bản đồ.
- **Thanh toán**: sửa lỗi `P2022` do `order.update` trả full record; tách `calculatePaymentState`, AuditLog, chống trùng 5s; unit test đủ/một phần/vượt/hoàn tiền.
- **QA**: `prisma validate`, `tsc`, `eslint`, 53/53 test, build Production đều đạt. Báo cáo trong `docs/`.

## Triển khai lại nhận và giao tận nhà (chờ migration)
- **Trạng thái**: Source/test hoàn tất; migration mới đã tạo nhưng **chưa áp dụng** trên Neon Production.
- **Bảo mật**: Bằng chứng xác nhận do server ký (JWT/HMAC), gắn userId, bookingSessionId, loại địa chỉ, tọa độ, địa chỉ và hạn 15 phút. Client gửi vị trí thô; mọi cờ xác nhận do client gửi đều bị bỏ qua.
- **Chống replay**: Bảng `LocationConfirmationNonce` lưu nonce hash (`@unique`), tiêu thụ bằng `updateMany` có điều kiện `consumedAt: null` và `expiresAt > now` trong cùng transaction tạo đơn. Hai địa chỉ cần hai nonce riêng.
- **Tạo đơn**: Dùng dữ liệu địa chỉ từ token đã ký, không tin payload địa chỉ sau khi xác nhận. Sai lệch tọa độ/địa chỉ/user/session/loại địa chỉ bị từ chối.
- **Giao diện**: `/dat-lich` bật lại lựa chọn tận nhà, xác nhận riêng PICKUP/DELIVERY kể cả khi cùng vị trí, hiển thị trạng thái chưa/đã/hết hạn và chống gửi trùng.
- **Admin**: Chi tiết đơn hiển thị badge "Khách đã xác nhận"/"Địa chỉ lịch sử" và thời điểm xác nhận; vẫn dùng RBAC/branch scope hiện tại.
- **Kiểm tra**: `prisma validate`, `tsc --noEmit`, `eslint src tests`, `test:security` 41/41, `build` 39 route đạt.
- **Chờ**: Phê duyệt và áp dụng `20261206000000_location_confirmation_nonce` trước khi đưa luồng này lên Production.

## Chuẩn bị phát hành v1 (release preparation)
- **Trạng thái**: Rà soát và chuẩn bị; không deploy, không commit, không migration.
- **Phân quyền**: `/tai-khoan` bị giới hạn CUSTOMER ở proxy và server page; CUSTOMER đăng nhập xong về `/`; security tests bổ sung kiểm tra role/path/next (31 test đạt).
- **Bảo mật đặt lịch**: giao nhận tận nhà tạm khóa ở UI và API do backend chưa xác thực vị trí; luồng mang đồ đến cửa hàng vẫn hoạt động. Thiết kế bảng nonce + unique + transaction đã báo cáo, chờ phê duyệt migration.
- **Giao diện**: hoàn thiện trang chủ, đặt lịch, danh sách/chi tiết đơn, tài khoản, đăng nhập/đăng ký và BottomNavigation; trạng thái tiếng Việt, responsive mobile.
- **API chi tiết đơn**: bổ sung notes, lịch sử trạng thái, đơn giá, lịch sử thanh toán và lịch sử giao nhận từ query hiện tại; vẫn lọc theo `customerId` từ session.
- **ESLint**: sửa 6 error và 2 warning trên toàn `src` mà không dùng eslint-disable; lint hiện sạch.
- **Kiểm tra release**: `prisma validate`, `tsc --noEmit`, `eslint src`, `test:security` (31/31), `build` (38 route) đều đạt.
- **Các thành phần chờ**: migration nonce, xác nhận vị trí backend, PWA, thông báo, địa chỉ yêu thích, đặt lại đơn, chỉnh sửa hồ sơ/đổi mật khẩu khách hàng. Xem `RELEASE_CHECKLIST.md`.

## Gộp form đăng nhập khách hàng và quản trị
- **Trạng thái**: Hoàn thành source code; không thay đổi database, schema, migration hoặc mật khẩu tài khoản.
- **Thay đổi**: `/dang-nhap` còn một form duy nhất nhận số điện thoại hoặc username và mật khẩu, có hiện/ẩn mật khẩu, trạng thái đang đăng nhập và lỗi tiếng Việt. `/admin/login` chuyển hướng về `/dang-nhap`. Không còn tab hoặc bộ chọn vai trò.
- **Xác thực**: Tách logic dùng chung trong `credential-policy.ts`; CUSTOMER vẫn tra theo phone và quản trị vẫn tra theo username, dùng Argon2id như cũ. Vai trò lấy từ database sau khi xác thực. API cũ `/api/auth/login` và `/api/admin/auth/login` được giữ và dùng chung logic, không thay thuật toán hash.
- **Định danh trùng**: Nếu một chuỗi khớp cả phone của khách và username của quản trị, hệ thống kiểm tra mật khẩu trên từng danh tính; chỉ tạo session khi đúng một danh tính khớp. Nếu cả hai cùng khớp, trả thông báo chung và không tạo session.
- **Điều hướng**: CUSTOMER → `/don-hang`; ADMIN/MANAGER → `/admin`; STAFF → `/admin/orders`; SHIPPER → `/admin/deliveries`; `mustChangePassword` → `/admin/change-password`. `next` được kiểm tra same-origin và giới hạn theo vai trò để chống open redirect và chặn CUSTOMER vào `/admin`. Proxy chuyển người chưa đăng nhập về `/dang-nhap` kèm `next`.
- **Kiểm tra**: `prisma validate`, `tsc --noEmit`, ESLint trên các file thay đổi, `npm run build` (37 route) và `npm run test:security` 30/30 đạt. HTTP production local xác nhận form hợp nhất, redirect bảo vệ, `/admin/login` → `/dang-nhap`, API lỗi trả 401 chung, CUSTOMER bị chặn khỏi `/admin`, STAFF bị chuyển khỏi khu vực khách hàng và logout xóa cookie. Không chạy migrate/seed hoặc đọc/ghi dữ liệu tài khoản thật.

## Khắc phục PrismaClientValidationError tại Dashboard Admin
- **Nguyên nhân**: Prisma Schema khai báo quan hệ nullable `Order.processing -> OrderProcessing`; client generate trong workspace cũng có relation này. Lỗi `Unknown argument processing` phù hợp với Next dev process đang giữ client/runtime bundle cũ. Bảng processing chưa được migration deploy có thể gây P2021 sau khi runtime được làm mới.
- **Sửa đổi**: Giữ thống kê qua relation đã khai báo; thêm fallback chỉ khi P2021 chỉ rõ bảng `OrderProcessing` chưa tồn tại, dùng các OrderStatus legacy đã có. Lỗi Prisma khác tiếp tục được ném ra. Giữ nguyên branch scope và chỉ ADMIN/MANAGER được xem Dashboard.
- **Kiểm tra**: `prisma validate`, `prisma generate`, `tsc --noEmit`, `npm run build` thành công. Không có listener dev trên port 3000 để restart. Không truy vấn trang `/admin`/Neon trong lượt này.

## Tối ưu luồng đơn hàng, POS và tiến độ giặt/sấy
- **Trạng thái**: Hoàn tất source code và migration dự thảo; không kết nối hoặc thay đổi Neon.
- **Tiến độ xử lý**: Thêm `OrderProcessing` và lịch sử append-only riêng khỏi OrderStatus, DeliveryTask và thanh toán. Admin/Manager/Staff cập nhật trong chi tiết đơn hoặc bảng tiến độ; API giới hạn theo quyền và chi nhánh, từ chối Shipper. Ghi chú chỉ được khách thấy khi nhân viên đánh dấu công khai; CUSTOMER chỉ đọc đơn thuộc hồ sơ của mình qua API và trang chi tiết riêng.
- **Dịch vụ giặt-only**: Thêm cấu hình `Service.requiresDrying` và snapshot `OrderItem.requiresDrying`; form Dịch vụ cho ADMIN/MANAGER cấu hình. Đơn giặt-only bỏ bước sấy.
- **POS**: Chỉ nhận tên và đúng 3 chữ số cuối; tạo hồ sơ walk-in không số điện thoại, không ghép tài khoản theo suffix, lưu suffix ở đơn. Đăng ký/đăng nhập khách bằng SĐT đầy đủ giữ nguyên.
- **Đặt lịch/bản đồ**: Gộp xác nhận bản đồ vào nút gửi đơn; yêu cầu địa chỉ và tọa độ cho lấy/giao tận nhà ở frontend và API; khóa gửi lặp tại client.
- **Liên hệ**: Dùng số shop `0943099382` qua tel link và Zalo `zalo.me/0943099382` do chủ dự án cung cấp; thêm trang chủ, footer, đặt lịch và cài đặt Admin.
- **Quản trị**: Dashboard có số liệu theo phạm vi chi nhánh; bổ sung chỉ số tiến độ. Danh sách đơn vẫn lọc ngày/trạng thái và tìm tên/mã/suffix; workflow dùng API tiến độ riêng. Không xóa chức năng nghiệp vụ.
- **Migration chưa áp dụng**: `20261204023000_walkin_and_order_processing` thay đổi nullable phone, suffix, cấu hình sấy và bảng tiến độ; cần áp dụng sau migration OrderAddress đang có trong repo nếu migration đó vẫn pending ở môi trường đích.
- **Kiểm tra**: Prisma format/validate/generate và TypeScript thành công; security regression 13/13 thành công (shim tạm cho lỗi `uv_os_get_passwd` của môi trường Windows, đã xóa); Next build thành công. Chưa kiểm thử tương tác với tài khoản thật hoặc DB.

## Bản đồ vị trí giao nhận trong Admin
- **Trạng thái**: Hoàn thành phần source; chưa áp dụng migration lên Neon.
- **Nguyên nhân**: Form chọn bản đồ chỉ gửi chuỗi địa chỉ, API không nhận/lưu latitude/longitude; API/Admin detail cũng chưa trả snapshot vị trí. SELECT read-only xác nhận Neon chưa có `OrderAddress` và `AddressLocationSource`.
- **Thay đổi**: Form gửi riêng PICKUP/DELIVERY; API lưu `OrderAddress` cùng task lấy hàng; Admin order detail và danh sách giao nhận có bản đồ MapLibre/OSM, marker chỉ có khi tọa độ hợp lệ, địa chỉ/ghi chú/tọa độ và liên kết Google Maps. Bổ sung tương thích dữ liệu cũ chỉ có địa chỉ.
- **Phân quyền**: ADMIN xem theo phạm vi hiện tại; MANAGER/STAFF vẫn bị giới hạn chi nhánh; SHIPPER chỉ nhận tọa độ của task được giao trong trang giao nhận và không được xem chi tiết đơn; CUSTOMER bị từ chối Admin.
- **Migration chờ triển khai**: `20261204020000_order_address_location` tạo enum và bảng mới dạng additive; không backfill/tạo tọa độ cho đơn cũ.
- **Kiểm tra**: Prisma format/validate/generate đạt; `tsc --noEmit` đạt; security regressions 10/10 đạt; `npm run build` đạt; API chi tiết đơn và giao nhận trả 401 khi gọi không có session. Chưa chạy API có session Admin trên Neon vì bảng chưa được tạo.

## Thiết kế lại giao diện thương hiệu
- **Trạng thái**: Hoàn thành phần source code; chưa thay đổi database, API hoặc luồng nghiệp vụ.
- **Tài sản**: Sao chép `hinh/hinhnen.webp` và `hinh/logoweb.jpg` vào `public/brand/`; SHA-256 xác nhận các bản sao trùng khớp ảnh gốc.
- **Giao diện**: Tạo hero ảnh/nội dung thành hai vùng, logo dùng chung, áp dụng cho trang chủ, đặt lịch, đơn hàng, đăng nhập/đăng ký khách hàng, đăng nhập/đổi mật khẩu Admin và sidebar Admin.
- **Kiểm tra**: `npx tsc --noEmit` và `npm run build` thành công. Đã xem ảnh desktop, tablet và mobile qua Edge headless; có giới hạn mô phỏng viewport ngang cần xác nhận trên thiết bị thật.

## Khắc phục P2022 và xác minh website local
- **Trạng thái**: Đã áp dụng migration Admin sau khi kiểm tra SQL/status; đã sửa source và kiểm tra HTTP local. Không chạy seed.
- **Nguyên nhân xác nhận**: Neon thiếu `User.username` và `User.mustChangePassword` trong khi Prisma Client/API truy vấn hai field này; migration Admin đang pending.
- **Database**:
  - `20261204014400_admin_customer_auth_split` áp dụng thành công; `migrate status` báo schema up to date.
  - SELECT xác nhận `phone` và `username` nullable, `mustChangePassword` NOT NULL default false, hai unique index phone/username tồn tại.
  - Giữ `Order.scheduledAt` và `DeliveryTask.scheduledAt` trong schema để không đề xuất xóa cột. Enum `AddressLocationSource` và bảng `OrderAddress` còn thiếu; chưa có API/service sử dụng nên chưa tạo migration.
  - Trước onboarding, có 1 ADMIN active chưa có username; không thể đăng nhập bằng username cho đến khi có chỉ định của chủ hệ thống.
- **Onboarding Admin**: Sau yêu cầu trực tiếp của chủ hệ thống, cập nhật đúng tài khoản ADMIN đang tồn tại với username do chủ hệ thống chọn; password được băm Argon2id và `mustChangePassword` bật. Không tạo tài khoản mới, không ghi giá trị bí mật vào log.
- **Source**: Giữ `scheduledAt` tương thích trong hai model; không thay đổi logic lập lịch. Auth/RBAC không bị nới lỏng.
- **Kiểm tra**: Prisma format/validate/generate, `tsc --noEmit`, build đều đạt; security regression 5/5 trên WSL. Full ESLint còn 7 lỗi React Hooks ở các màn hình khách hàng/quản trị và `OsmMapPicker`. HTTP local: các trang chính/auth và health/public services 200; route bảo vệ redirect/401 đúng; login Admin thành công 200 và chuyển tới đổi mật khẩu bắt buộc. Không in password, hash hoặc session.
- **Còn lại**: Full ESLint còn các lỗi React Hooks ngoài phạm vi P2022; tài khoản Admin phải đổi password sau lần đăng nhập đầu.

## Đồng bộ DeliveryTask.scheduledAt với Neon
- **Trạng thái**: Hoàn thành thay đổi source; không kết nối hoặc thay đổi database.
- **Kết quả**:
  - Bổ sung `scheduledAt DateTime? @db.Timestamptz(6)` vào model `DeliveryTask` để khớp migration init và cột Neon hiện có.
  - Giữ lại `Order.scheduledAt` nullable trong Prisma Schema để schema diff không đề xuất xóa cột còn trên Neon.
  - Các field, index và quan hệ khác của `DeliveryTask` khớp migration init; không đổi nghiệp vụ thời gian hẹn.
  - Trang giao nhận khai báo field trong kiểu giao diện; API không chọn field riêng và giao diện hiện không hiển thị nó.
- **Kiểm tra**: `npx prisma format`, `npx prisma validate`, `npx prisma generate` (Prisma Client 7.10.1) và `npx tsc --noEmit` đều thành công.

## Read-only Kiểm tra Neon Trước Migration Auth
- **Trạng thái**: Đã chạy migrate status và SELECT read-only; không chạy migration/seed hoặc thay đổi dữ liệu.
- **Kết quả**:
  - Cấu hình dùng Neon PostgreSQL: runtime pooled, Prisma Migrate direct.
  - Có 2 migration trong repo: init đã áp dụng; `20261204014400_admin_customer_auth_split` đang pending. Bảng `_prisma_migrations` có một bản ghi init đã hoàn tất, không có failed/unfinished.
  - Bảng User hiện thiếu `username` và `mustChangePassword`; `phone` vẫn NOT NULL. Chỉ đọc metadata cột, không đọc dữ liệu hash.
  - Role ADMIN tồn tại và có 1 User active được gán role đó. Do chưa có cột username, không thể xác nhận giá trị username; migration auth không backfill username và seed-admin sẽ không tạo thêm Admin khi đã có Admin theo role.
  - Migration auth chỉ nới nullable phone, thêm username nullable/unique và mustChangePassword default false; không có thao tác xóa/cập nhật dữ liệu nghiệp vụ.
  - Schema drift: DB còn `scheduledAt` ở Order/DeliveryTask (0 giá trị khác NULL trong 2 hàng mỗi bảng); DB chưa có enum `AddressLocationSource` hoặc bảng `OrderAddress`, dù schema có khai báo.
- **Kết luận**: Có thể áp dụng riêng migration auth sau phê duyệt; chưa thể khôi phục username Admin bằng seed hiện tại. Cần quy trình adoption/reset Admin riêng được phê duyệt. Không cần baseline vì migration init đã được ghi nhận thành công.

## Rà soát P2022 và Khôi phục Đăng nhập Admin
- **Trạng thái**: Chỉ kiểm tra mã và migration; không kết nối database, chạy migration/seed hoặc sửa `.env.local`.
- **Kết quả**:
  - Cấu hình local dùng Neon PostgreSQL: `DATABASE_URL` pooled, `DIRECT_URL` direct; không ghi URL/credentials vào log.
  - Runtime chọn User.username/mustChangePassword trong `getCurrentUser()` và API Admin. API đơn hàng khách hàng qua `requireRole()` cũng gọi hàm này; vì vậy cột username thiếu gây P2022 cho cả trang chủ, API tài khoản/đơn hàng và đăng nhập Admin.
  - Migration auth hiện có bổ sung nullable unique username, mustChangePassword default false và bỏ NOT NULL trên phone; không xóa dữ liệu. Trạng thái applied trong database, cột thực tế và tài khoản/role ADMIN chưa thể xác nhận do không kết nối.
  - Phát hiện lệch schema khác: migration init còn `scheduledAt` không còn trong schema; migration hiện có chưa tạo enum `AddressLocationSource` hoặc bảng `OrderAddress`.
  - Luồng Admin dùng username, Argon2 verify, isActive/role gate, session cookie và bắt buộc đổi mật khẩu; customer vẫn dùng phone và bị giới hạn CUSTOMER. Không phát hiện bypass xác thực trong các luồng đã rà soát.
- **Bước tiếp theo**: Sau khi được phép kết nối, chạy `npx prisma migrate status` và truy vấn chỉ đọc để xác nhận migration/cột/tài khoản trước khi quyết định deploy hoặc bootstrap Admin.

## Điều tra Lỗi Thiếu Cột và Đăng nhập Admin
- **Trạng thái**: Đã kiểm tra mã/schema/config ở chế độ chỉ đọc; chưa kết nối hoặc thay đổi database.
- **Kết quả**:
  - Runtime dùng `DATABASE_URL`; Prisma Migrate ưu tiên `DIRECT_URL`. Cấu hình local trỏ tới cùng database Neon `neondb` (URL pooler cho runtime, direct cho migration).
  - Schema khai báo `User.username` nullable/unique, `mustChangePassword` có default `false`, `phone` nullable; migration `20261204014400_admin_customer_auth_split` tạo/cập nhật đúng các trường này.
  - Không thể xác nhận migration đã áp dụng hay có tài khoản ADMIN trong database do yêu cầu không kết nối database.
  - Admin login dùng username, `argon2.verify`, kiểm tra isActive/role; `/admin/login` được proxy cho truy cập công khai. Đăng nhập khách hàng vẫn dùng phone và chỉ chấp nhận role CUSTOMER.
  - `BOOTSTRAP_ADMIN_PASSWORD` hiện được cấu hình nhưng giá trị không được đọc ra báo cáo. Do URL đang trỏ tới Neon, fallback `admin123` không được phép bởi điều kiện local-development.
  - Không có test đăng nhập chuyên biệt; bộ `test:security` hiện có đạt 5/5.
- **Kiểm tra**: `npx tsc --noEmit`, `npx prisma validate`, `npm run build`, `npm run test:security` đều thành công. Không chạy migration/seed và không thay đổi `.env.local`.

## Khắc phục Các Lỗ hổng Phân quyền và Bootstrap Admin
- **Trạng thái**: Hoàn tất code và kiểm thử; không kết nối database, chạy migration/seed hoặc sửa `.env.local`.
- **Công việc đã thực hiện**:
  - Đăng ký khách hàng từ chối số điện thoại đã có hồ sơ tại cửa hàng; không gắn tài khoản mới vào hồ sơ có sẵn.
  - Bảo vệ trang chi tiết đơn quản trị bằng quyền đọc đơn và truy vấn theo branchId; giới hạn danh sách khách, đơn lồng nhau và số đếm theo chi nhánh.
  - Từ chối quyền truy cập API thanh toán của SHIPPER/CUSTOMER ở server và loại quyền thu tiền SHIPPER khỏi seed, đồng thời dọn grant cũ khi chạy seed.
  - Chỉ cho dùng mật khẩu bootstrap mặc định khi NODE_ENV là development và URL database trỏ loopback; các trường hợp khác bắt buộc BOOTSTRAP_ADMIN_PASSWORD.
  - Thêm kiểm thử hồi quy độc lập database cho đăng ký, scope chi nhánh, role thanh toán và cấu hình mật khẩu bootstrap.
- **Kiểm tra**: `npm run test:security` (5/5), `npx tsc --noEmit`, `npx prisma validate`, `npm run build` và ESLint các file đã sửa đều thành công.

## Tách Seed Admin và Seed Dữ liệu Kinh doanh; Bổ sung Scope Chi nhánh
- **Trạng thái**: Hoàn tất code; chưa chạy seed, migration hoặc kết nối database.
- **Công việc đã thực hiện**:
  - Tách `prisma/seed-admin.ts` khỏi `prisma/seed-business.ts`; thêm `npm run db:seed:admin` và `npm run db:seed:business`, cấu hình Prisma CLI seed về business-only.
  - Bootstrap Admin không ghi log mật khẩu, yêu cầu mật khẩu cấu hình ở production, dùng Argon2id và không thay đổi tài khoản ADMIN đã tồn tại; không chạm điện thoại, hồ sơ khách, dịch vụ hoặc chi nhánh.
  - Thêm kiểm tra scope chi nhánh cho chi tiết/cập nhật đơn hàng, thanh toán và giao nhận; ADMIN toàn cục, MANAGER/STAFF theo branchId, SHIPPER theo nhiệm vụ được giao trong cùng chi nhánh.
  - Cập nhật RBAC, quyết định và hướng dẫn biến môi trường.
- **Kiểm tra**: `npx tsc --noEmit`, `npx prisma validate`, `npm run build`.

## Tách Phương thức Đăng nhập Admin & Khách hàng
- **Trạng thái**: Hoàn tất code; migration mới đã tạo nhưng chưa chạy trên database.
- **Công việc đã thực hiện**:
  - Xác nhận `/admin/login` dùng username + password; `/dang-nhap` dùng phone + password. Hai API từ chối role của luồng còn lại; đăng ký chỉ gán role `CUSTOMER`.
  - Bảo vệ API bằng role/permission phía server, giới hạn khách hàng ở hồ sơ/đơn của chính mình, chỉ cho shipper cập nhật nhiệm vụ đã phân công; giới hạn dashboard/cài đặt và menu theo role.
  - Cập nhật seed để tạo `admin` / `admin123` (Argon2id), không cần điện thoại, chỉ khi chưa có tài khoản ADMIN; tài khoản mới phải đổi mật khẩu lần đầu. Có thể cung cấp `BOOTSTRAP_ADMIN_PASSWORD` và `BOOTSTRAP_ADMIN_PHONE` tùy chọn.
  - Thêm trang/API đổi mật khẩu bắt buộc và chặn server-side việc dùng API quản trị trước khi đổi.
  - Tạo migration bổ sung `username`, `mustChangePassword` và cho phép `phone` rỗng; không chạy migration lên database.
  - Đã cập nhật `DECISIONS.md` và `.env.example`.
- **Kiểm tra**: `npx prisma validate`, `npx tsc --noEmit`, `npm run build` và ESLint các file đã sửa thành công. `npm run lint` toàn dự án còn 7 lỗi React Hooks ở các file không thuộc thay đổi. Migration chưa được áp dụng.

## Chuyển Bản đồ sang MapLibre GL JS + OpenStreetMap (OSM Raster Tiles)
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Tạo cấu hình tập trung cho tile OSM và attribution.
  - Tạo `OsmMapPicker` hỗ trợ kéo marker, chọn vị trí, GPS tùy chọn, nhập địa chỉ thủ công và responsive.
  - Tích hợp bản đồ vào trang đặt lịch, bỏ Goong keys và các API proxy Goong cũ.

## Triển khai Bản đồ Goong (MapLibre GL JS + Goong)
- **Trạng thái**: Hoàn thành triển khai code; trước đây chờ cấu hình API keys để kiểm thử trực tiếp.
- **Công việc đã thực hiện**:
  - Cài đặt MapLibre, tạo API proxy geocode/reverse và tích hợp bản đồ vào form đặt lịch.
  - Bảo vệ REST API key phía server và hỗ trợ nhập địa chỉ thủ công.

## Cập nhật Nghiệp vụ Bản đồ Goong & Quy trình Gọi điện Chủ động
- **Trạng thái**: Hoàn thành cập nhật thiết kế & loại bỏ `scheduledAt`.
- **Công việc đã thực hiện**:
  - Chốt dùng MapLibre GL JS + Goong theo hạn mức miễn phí, không tự động phát sinh phí.
  - Loại bỏ `scheduledAt` khỏi schema và luồng tạo đơn; cập nhật tài liệu nghiệp vụ.

## Thiết kế Tính năng Chọn Địa chỉ Giao nhận bằng Bản đồ Tương tác
- **Trạng thái**: Hoàn thành phân tích & cập nhật thiết kế.
- **Công việc đã thực hiện**:
  - Bổ sung `AddressLocationSource` và model `OrderAddress`, ràng buộc duy nhất địa chỉ theo đơn và loại địa chỉ.
  - Đồng bộ tài liệu cơ sở dữ liệu, API và nghiệp vụ.

## Cải tiến UX/UI Website Khách hàng & Cập nhật 2 Dịch vụ Chính thức
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Cập nhật header theo session, đơn giản hóa form đặt lịch và dùng selectable cards.
  - Cập nhật dịch vụ đang hoạt động và tạo báo cáo UX.

## Khắc phục lỗi API Đăng ký Khách hàng HTTP 500
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Cấu hình `AUTH_SECRET` local và bảo toàn `CustomerProfile` hiện có khi liên kết tài khoản khách.

## Sửa lỗi Đăng ký/Đăng nhập & Cảnh báo SSL PostgreSQL
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Bổ sung liên kết đăng ký/đăng nhập và xác nhận mật khẩu.
  - Chuẩn hóa SSL PostgreSQL bằng `sslmode=verify-full`.

## Giai đoạn 2 – Nhiệm vụ 16: Chuẩn bị Kiểm thử UAT trên Trình duyệt Thực tế
- **Trạng thái**: Hoàn thành tài liệu UAT.
- **Công việc đã thực hiện**: Tạo checklist kiểm thử cho website khách hàng và trang quản trị trên Desktop/Mobile.

## Giai đoạn 2 – Nhiệm vụ 15: Kiểm thử Tích hợp & Rà soát Hệ thống
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Rà soát nghiệp vụ, RBAC/IDOR, tài chính và tạo báo cáo kiểm thử giai đoạn 2.

## Giai đoạn 2 – Nhiệm vụ 14: Website Khách hàng Đặt Giặt Sấy Online
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Tạo đăng ký bằng SĐT + mật khẩu Argon2id, dịch vụ công khai và API đơn hàng giới hạn theo khách.
  - Hoàn thiện trang chủ, đăng ký, đặt lịch và theo dõi đơn.

## Giai đoạn 2 – Nhiệm vụ 13: Quản lý Quy trình Giặt sấy & Giao trả đồ
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Tạo API cập nhật trạng thái đơn/giao nhận, lịch sử trạng thái và giao diện quy trình.

## Giai đoạn 2 – Nhiệm vụ 12: Hệ thống Thanh toán, Ghi nhận Doanh thu & Đơn hàng nhiều dịch vụ
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Tạo API thanh toán/hoàn tiền liên kết giao dịch gốc, báo cáo doanh thu và giao diện thanh toán.
  - Bảo toàn giao dịch append-only và tách dòng tiền khỏi doanh thu.

## Giai đoạn 2 – Nhiệm vụ 10 (Hoàn tất): Bảng giá chính thức & Tạo đơn tại quầy
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Seed bảng giá dịch vụ idempotent.
  - Hoàn thiện tạo đơn WALK_IN nhiều dịch vụ, snapshot giá và lịch sử trạng thái.

## Giai đoạn 2 – Nhiệm vụ 10: Quản lý Khách hàng & Tiếp nhận Đơn tại quầy
- **Trạng thái**: Hoàn thành phần khách hàng, danh sách/chi tiết đơn hàng và API.
- **Công việc đã thực hiện**: Tạo API khách hàng/đơn hàng, bộ tiện ích giá và giao diện quản lý.

## Giai đoạn 2 – Nhiệm vụ 9: Xây dựng Admin Dashboard
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Tạo AdminShell, bảo vệ `/admin/*` và dashboard đọc số liệu thực tế.
  - Hoàn thiện các trang quản trị đơn hàng, khách hàng, dịch vụ, thanh toán, giao nhận, báo cáo và cài đặt.

## Giai đoạn 2 – Nhiệm vụ 8: Xây dựng Authentication & RBAC
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**:
  - Tạo JWT HS256 session cookie, helpers RBAC/IDOR và API login/logout/me.
  - Dùng Argon2id và bảo vệ các khu vực khách hàng/quản trị.

## Giai đoạn 2 – Nhiệm vụ 7: Seed Database & Khởi tạo Tài khoản Admin
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Seed idempotent Branch, Roles, Permissions và tài khoản Admin; trước đây cấu hình bootstrap qua biến môi trường.

## Giai đoạn 2 – Nhiệm vụ 6: Thực thi Migration đầu tiên
- **Trạng thái**: Hoàn thành ở thời điểm trước.
- **Công việc đã thực hiện**: Đã áp dụng migration đầu tiên lên Neon và kiểm tra trạng thái schema.

## Giai đoạn 2 – Nhiệm vụ 5: Chuẩn bị Prisma Migration đầu tiên
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Tạo migration SQL đầu tiên và kiểm tra không chứa lệnh DROP/DELETE/TRUNCATE.

## Giai đoạn 2 – Nhiệm vụ 3: Chuẩn bị kết nối Neon
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Cấu hình PrismaPg/Pool, tách DATABASE_URL và DIRECT_URL, kiểm tra kết nối.

## Giai đoạn 2 – Nhiệm vụ 2: Xây dựng Prisma Schema
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Tạo schema nghiệp vụ và cấu hình Prisma 7; đã validate/generate.

## Giai đoạn 2 – Nhiệm vụ 1: Khởi tạo Project
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Khởi tạo Next.js App Router, TypeScript, Tailwind, Prisma và cấu trúc Modular Monolith.

## Giai đoạn 1: Phân tích & Thiết kế Hệ thống
- **Trạng thái**: Hoàn thành
- **Công việc đã thực hiện**: Tạo tài liệu kiến trúc, cơ sở dữ liệu, RBAC, API, bảo mật, nghiệp vụ và UX cho hệ thống Ly Ly 6.

# DECISIONS.md – CÁC QUYẾT ĐỊNH KIẾN TRÚC & NGHIỆP VỤ

## Quyết định release final
- Migration xóa mềm là additive (`ADD COLUMN deletedAt` + 3 index), không xóa dữ liệu; rollback bằng lệnh DROP COLUMN/INDEX riêng nếu có lệnh phê duyệt (không tự thực hiện).
- Mọi lệnh `create/update` trả về `Order`/`CustomerProfile` phải dùng `select`/`omit` rõ để không SELECT cột chưa migrate. Đây là nguyên nhân gốc của 3 lỗi thu tiền/đặt lịch/chi tiết đơn.
- Dùng lớp `soft-delete-compat` nhận diện cột/bảng lúc runtime; khi DB đủ schema thì tự bật archive/restore mà không cần đổi code.
- Giao nhận tận nhà: 1 địa chỉ dùng chung cho lấy và giao, 1 token/nonce, sinh 2 bản ghi `OrderAddress`; không bỏ xác nhận backend.
- Kiểm thử archive/restore trên Production bằng bản ghi test đã khôi phục ngay; không đụng đơn QA `LL6-20261206-5848`, không tạo giao dịch tài chính giả.

## Dashboard khi bảng tiến độ chưa migrate
- Dashboard tiếp tục dùng quan hệ `Order.processing` khi có schema tiến độ. Chỉ lỗi P2021 chỉ ra `OrderProcessing` chưa tồn tại mới kích hoạt fallback theo `Order.status` legacy; lỗi Prisma khác không bị che.
- Prisma Client phải được generate từ schema hiện tại và tiến trình Next.js dev phải restart để bỏ bundle client cũ.

## Tách tiến độ giặt/sấy khỏi vòng đời đơn hàng
- Dùng `OrderProcessing`/`OrderProcessingHistory` độc lập với `Order.status`, giao nhận và thanh toán; ghi actor/time và không sửa lịch sử cũ.
- `Service.requiresDrying` khai báo dịch vụ có cần sấy; `OrderItem.requiresDrying` là snapshot để thay đổi cấu hình dịch vụ không ảnh hưởng đơn cũ. Giá trị mặc định migration là true; ADMIN/MANAGER xác nhận dịch vụ chỉ giặt sau khi migration được triển khai.
- Walk-in lưu đúng 3 chữ số cuối tại `Order.customerPhoneSuffix`; `CustomerProfile.phone` nullable dành cho hồ sơ không cung cấp SĐT. Không tìm hồ sơ hay liên kết tài khoản bằng suffix.
- Thêm migration additive `20261204023000_walkin_and_order_processing`; không áp dụng production khi chưa được duyệt. Nếu `20261204020000_order_address_location` còn pending, phải chạy trước vì code đã truy vấn OrderAddress.
- Đơn lịch sử không có processing row tiếp tục hiển thị trạng thái đơn cũ; Admin chuyển trạng thái xử lý sẽ tạo bản ghi tiến độ riêng, không sửa Order.status.

## Snapshot vị trí giao nhận
- Lưu mỗi vị trí lấy/giao thành snapshot `OrderAddress`; tọa độ nullable để hỗ trợ địa chỉ nhập tay, không tạo marker nếu không có tọa độ.
- Bản đồ Admin dùng chung MapLibre và `MAP_CONFIG` hiện có (OSM, không có Goong token/proxy trong code hiện tại).
- SHIPPER chỉ nhận snapshot khớp loại và nhiệm vụ được phân công; không cấp quyền xem chi tiết đơn.
- Migration tạo enum/bảng là additive, không backfill dữ liệu cũ và phải được duyệt/áp dụng riêng trước khi deploy code truy vấn model mới.

## Nhận diện giao diện Ly Ly 6
- Dùng ảnh gốc `hinh/hinhnen.webp` và logo `hinh/logoweb.jpg` qua các bản sao trong `public/brand/`; không sửa/ghi đè ảnh gốc.
- Hero và màn hình xác thực đặt ảnh và nội dung ở các vùng riêng; ảnh giữ tỷ lệ gốc, mobile xếp ảnh phía trên form.
- Giữ nguyên API, authentication, nghiệp vụ và dữ liệu; logo thương hiệu được dùng chung trong header khách hàng và các vùng đăng nhập/Admin.

## Các quyết định đã chốt trong thiết kế
1. **Kiến trúc Single Codebase (Modular Monolith)**: Dùng chung Next.js App Router cho cả Website Khách hàng và Trang Quản trị để dùng chung tầng nghiệp vụ và Prisma schema, giảm chi phí vận hành và bảo trì.
2. **Hỗ trợ Đa chi nhánh ngay từ đầu**: Thêm bảng `Branch` và khóa ngoại `branchId` vào các bảng chính (`User`, `Service`, `Order`, `PaymentTransaction`, `Expense`, `CashShift`).
3. **Định danh Khách hàng bằng SĐT duy nhất**: Bảng `CustomerProfile` dùng `phone` làm khóa duy nhất (Unique) để chống tạo trùng lặp khách hàng giữa khách đặt online và khách vãng lai tại quầy.
4. **Snapshot giá tại thời điểm xác nhận**: Bảng `OrderItem` lưu cứng `serviceName`, `unit`, `unitPrice` để đảm bảo thay đổi bảng giá không ảnh hưởng đơn cũ.
5. **Dữ liệu tài chính bất biến (Append-only)**: Không cho phép xóa `PaymentTransaction`, `Expense`, `CashShift`; sai sót phải xử lý bằng giao dịch điều chỉnh/hoàn tiền.
6. **Đăng nhập khách hàng**: Sử dụng Số điện thoại + Mật khẩu (chưa bắt buộc SMS OTP ở phiên bản đầu), có chức năng đổi mật khẩu và khôi phục mật khẩu an toàn.
7. **Báo cáo tài chính**: Tách biệt Tiền thực thu (dòng tiền) và Doanh thu dịch vụ ghi nhận; theo dõi chi phí, hoàn tiền, công nợ, lợi nhuận ước tính; lọc theo ngày, tháng, năm và khoảng thời gian.
8. **Khối lượng tối thiểu, làm tròn & phụ phí**: Cấu hình linh hoạt theo từng dịch vụ; chưa áp dụng mức tối thiểu cố định khi chưa có xác nhận.
9. **Nâng cấp thiết kế Database (16 bảng)**:
   - Tách `Role`, `Permission`, `RolePermission` thay cho enum cứng để phân quyền linh hoạt.
   - Bổ sung `parentTransactionId` và `PARTIALLY_REFUNDED` để kiểm soát hoàn tiền một phần/toàn bộ chính xác.
   - Bổ sung `CashAdjustment`, `DeliveryTaskHistory`, `PasswordResetToken`, `Notification`, `AuditLog` để đảm bảo tính kiểm toán và vận hành đầy đủ.
10. **Thiết kế Địa chỉ Bản đồ (`OrderAddress`)**:
   - Dùng model `OrderAddress` riêng gắn với `Order` (`@@unique([orderId, addressType])`) để lưu snapshot địa chỉ & tọa độ `Decimal(10,7)` cho cả `PICKUP` và `DELIVERY`.
   - Khi địa chỉ giao giống địa chỉ nhận, sao chép dữ liệu sang bản ghi `DELIVERY` độc lập để bảo toàn lịch sử.
11. **Nhà cung cấp Bản đồ & Quy trình Gọi điện Chủ động**:
   - Chọn **MapLibre GL JS + Goong** với chính sách **chỉ dùng hạn mức miễn phí** (tín dụng miễn phí một lần/hạn mức cần kiểm tra lại trên tài khoản Goong trước khi triển khai; không tự động nâng cấp, nạp tiền hay chuyển dịch vụ trả phí; fallback sang nhập địa chỉ thủ công khi hết hạn mức).
   - Loại bỏ hoàn toàn trường "Thời gian mong muốn" (`scheduledAt`). Cửa hàng chủ động gọi điện cho khách qua nút `tel:` ("Gọi khách lấy hàng" / "Gọi khách giao hàng").
   - Các cột nullable `Order.scheduledAt` và `DeliveryTask.scheduledAt` vẫn được khai báo trong Prisma vì đã tồn tại trong migration init và Neon; các field này chỉ đồng bộ cấu trúc, không bật lại tính năng hẹn giờ hoặc thay đổi quy trình gọi điện.
12. **Đăng nhập hợp nhất, giữ hai cơ chế xác thực**:
   - `/dang-nhap` là cổng đăng nhập duy nhất với một form: nhập số điện thoại hoặc tên đăng nhập cùng mật khẩu; không có bộ chọn vai trò.
   - Khách hàng (`CUSTOMER`) được xác thực bằng `phone` + `password` qua đúng cơ chế khách hàng; Quản trị & Nhân viên (`ADMIN`, `MANAGER`, `STAFF`, `SHIPPER`) được xác thực bằng `username` + `password` qua đúng cơ chế quản trị. Vai trò chỉ được lấy từ database sau khi xác thực thành công.
   - `/admin/login` chuyển hướng về `/dang-nhap`; người chưa đăng nhập truy cập khu vực bảo vệ được chuyển về `/dang-nhap` kèm `next` nội bộ.
   - Nếu cùng một chuỗi khớp cả số điện thoại khách hàng và username quản trị, chỉ tạo session khi mật khẩu chứng minh đúng một danh tính; nếu cả hai cùng khớp hoặc không xác định được, trả thông báo chung và không tạo session. Không mặc định chọn quyền cao hơn.
   - Sau đăng nhập (cập nhật release v1): CUSTOMER → `/`; ADMIN/MANAGER → `/admin`; STAFF → `/admin/orders`; SHIPPER → `/admin/deliveries`. `mustChangePassword` của tài khoản quản trị luôn ưu tiên `/admin/change-password`. Quyết định cũ CUSTOMER → `/don-hang` đã được thay để khách về trang chủ; `next` hợp lệ vẫn có thể đưa khách tới `/don-hang` hoặc `/tai-khoan`.
   - `next` chỉ chấp nhận đường dẫn nội bộ cùng origin, bị giới hạn theo vai trò: khách hàng không thể chuyển tới `/admin`, quản trị không bị chuyển sang khu vực khách hàng.
   - Giữ nguyên API đăng nhập khách hàng và quản trị cũ cho tương thích; cả hai dùng chung module xác thực để không lệch thuật toán hash, kiểm tra tài khoản hoạt động hoặc logic vai trò.
   - Chặn chéo hai luồng đăng nhập ở phía Server.
   - Tài khoản Admin khởi tạo dùng `admin` / `admin123` (mật khẩu được băm Argon2id), không bắt buộc số điện thoại và phải đổi mật khẩu trước khi truy cập các chức năng khác.
   - Tài khoản ADMIN cũ chưa có username phải được cấp username qua quy trình xác minh được chủ hệ thống duyệt; không suy username từ số điện thoại, không tự reset mật khẩu và không dùng seed để sửa tài khoản đã tồn tại.
   - Onboarding tài khoản ADMIN hiện có được thực hiện theo username và mật khẩu do chủ hệ thống cung cấp, lưu hash Argon2id và bật bắt buộc đổi mật khẩu ở lần đăng nhập đầu; không tạo thêm ADMIN.
13. **Tách bootstrap Admin khỏi seed dữ liệu kinh doanh**:
   - `npm run db:seed:admin` chỉ khởi tạo Admin nếu chưa tồn tại; không gọi seed branch/service và không sửa tài khoản đã có.
   - `npm run db:seed:business` giữ riêng việc seed Branch, Role, Permission, RolePermission và Service.
   - API giới hạn Admin toàn hệ thống, Manager/Staff theo chi nhánh được gán, Shipper theo nhiệm vụ được phân công và chi nhánh; phải từ chối user không có `branchId` khi cần scope.
14. **Ngăn nhận dạng nhầm khách hàng và siết quyền theo chi nhánh**:
   - Đăng ký trực tuyến không tự nhận/gắn `CustomerProfile` cũ chỉ dựa trên số điện thoại; hồ sơ tại quầy cần được cửa hàng xác minh trước khi liên kết.
   - Trang chi tiết đơn và API danh sách khách hàng chỉ trả dữ liệu thuộc chi nhánh cho MANAGER/STAFF; đơn lồng nhau và số đếm cũng phải cùng scope.
   - API thanh toán từ chối SHIPPER/CUSTOMER ở server kể cả khi database còn grant quyền cũ; seed kinh doanh loại quyền thu tiền của SHIPPER và xóa grant cũ đó.
15. **An toàn mật khẩu bootstrap Admin**:
   - `admin123` chỉ là fallback khi `NODE_ENV=development` và database URL trỏ `localhost`, `127.0.0.1` hoặc `::1`.
   - Các trường hợp khác yêu cầu `BOOTSTRAP_ADMIN_PASSWORD`; không in mật khẩu vào log.
- [ ] Danh sách dịch vụ chính thức và đơn giá khởi điểm (VNĐ/kg hoặc VNĐ/món).
- [ ] Số điện thoại liên hệ, Zalo/Facebook, Email và Giờ hoạt động của cửa hàng.
- [ ] Chính sách và biểu phí giao nhận tận nhà (miễn phí trong bán kính bao nhiêu km, phí ngoài bán kính).
- [ ] Chính sách đền bù/bảo quản đồ hiển thị trên website.

## Trạng thái release v1 (đối chiếu code)
- `/tai-khoan` chỉ dành cho CUSTOMER; proxy và server page đều kiểm tra role. ADMIN/MANAGER/STAFF/SHIPPER bị chuyển về trang của role.
- Giao nhận tận nhà (`PICKUP_DELIVERY`) đã có source/API xác nhận vị trí an toàn (token server + nonce bền vững), nhưng **vẫn chờ migration** `20261206000000_location_confirmation_nonce` trước khi dùng trên Production. Không tạo đơn với tọa độ chưa xác minh. Khách vẫn đặt đơn `DROP_OFF` bình thường.
- Cơ chế xác nhận vị trí backend dùng HMAC/JWT + bảng `LocationConfirmationNonce` (nonce hash unique, tiêu thụ nguyên tử trong transaction). Không dùng in-memory nonce, không tin cờ xác nhận từ frontend, không tự thêm dịch vụ trả phí. Không tự đặt bán kính phục vụ khi chưa có quy định kinh doanh.
- Chưa có API chỉnh sửa hồ sơ hoặc đổi mật khẩu cho CUSTOMER; trang tài khoản chỉ hiển thị thông tin và liên hệ cửa hàng. Chưa có quên/đặt lại mật khẩu.
- Các tính năng chưa triển khai: thông báo trong website, PWA, địa chỉ yêu thích, đặt lại đơn, gợi ý dịch vụ thường dùng, thu hồi session mọi thiết bị (chưa có `sessionVersion`).
- Biến môi trường Production cần thiết: `DATABASE_URL` (bắt buộc), `AUTH_SECRET` (bắt buộc), `DIRECT_URL` (cần cho migrate/seed). `NEXT_PUBLIC_APP_URL` và `NEXT_PUBLIC_APP_NAME` hiện không được code đọc. Không cần API key bản đồ vì dùng OSM.

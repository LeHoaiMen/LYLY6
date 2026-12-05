# DATABASE_DESIGN.md – THIẾT KẾ CƠ SỞ DỮ LIỆU (NÂNG CẤP)

## 1. Quy ước kỹ thuật (PostgreSQL & Prisma)
- **Primary Key**: `id` kiểu `String` (`@id @default(cuid())`) nhất quán toàn hệ thống.
- **Thời gian**: Lưu `TIMESTAMPTZ` (`DateTime @db.Timestamptz(6)`), hiển thị theo múi giờ `Asia/Ho_Chi_Minh`.
- **Tiền tệ (VNĐ)**: Dùng `Int` (`INTEGER`, không dùng `Float`), kết hợp `CHECK (amount >= 0)` hoặc `> 0` tùy ngữ cảnh.
- **Khối lượng**: Dùng `Decimal(8, 2)` (`@db.Decimal(8, 2)`).
- **Toàn vẹn & Đồng thời**: Mọi thao tác tài chính (thu tiền, hoàn tiền, điều chỉnh quỹ, chốt ca) và xác nhận đơn phải chạy trong `prisma.$transaction`.

## 2. Danh sách Enum
- `OrderType`: `WALK_IN` | `ONLINE`
- `DeliveryType`: `DROP_OFF` | `PICKUP_DELIVERY`
- `OrderStatus`: `PENDING_CONFIRMATION` | `CONFIRMED` | `RECEIVED` | `WASHING` | `DRYING` | `FOLDING` | `READY` | `DELIVERING` | `COMPLETED` | `CANCELLED`
- `PaymentStatus`: `UNPAID` | `PARTIAL` | `PAID` | `PARTIALLY_REFUNDED` | `REFUNDED`
- `PaymentMethod`: `CASH` | `BANK_TRANSFER`
- `TransactionType`: `PAYMENT` | `REFUND`
- `ExpenseCategory`: `UTILITIES` | `SUPPLIES` | `SALARY` | `RENT` | `MAINTENANCE` | `OTHER`
- `DeliveryTaskType`: `PICKUP` | `DELIVERY`
- `DeliveryTaskStatus`: `PENDING` | `ASSIGNED` | `IN_PROGRESS` | `COMPLETED` | `FAILED`
- `RoundingRule`: `NONE` | `CEIL_0_5` | `CEIL_1`
- `NotificationType`: `ORDER_STATUS` | `PAYMENT` | `DELIVERY` | `SYSTEM`
- `AddressLocationSource`: `SEARCH` | `PIN_DRAG` | `GPS`

## 3. Chi tiết các bảng (16 bảng chuẩn hóa)

### 3.1. `Branch` (Chi nhánh & Cấu hình cửa hàng)
- `id`: String (PK)
- `code`: String (Unique, vd: `LL6-CT01`)
- `name`: String
- `address`: String
- `phone`: String? (`CHỜ XÁC NHẬN`)
- `operatingHours`: Json? (Lịch hoạt động theo ngày - `CHỜ XÁC NHẬN`)
- `settings`: Json? (Cấu hình phí giao nhận, chính sách - `CHỜ XÁC NHẬN`)
- `isActive`: Boolean (default: true)
- `createdAt`, `updatedAt`

### 3.2. `Role`, `Permission`, `RolePermission` (RBAC linh hoạt)
- `Role`: `id` (PK), `code` (Unique: `ADMIN`, `MANAGER`, `STAFF`, `SHIPPER`, `CUSTOMER`), `name`, `description`
- `Permission`: `id` (PK), `code` (Unique: `order:create`, `order:confirm`, `payment:refund`, ...), `description`
- `RolePermission`: `roleId` (FK), `permissionId` (FK), `@@id([roleId, permissionId])`

### 3.3. `User` (Tài khoản đăng nhập)
- `id`: String (PK)
- `phone`: String (Unique - Định danh đăng nhập chính)
- `email`: String? (Unique)
- `passwordHash`: String
- `fullName`: String
- `roleId`: String (FK -> `Role.id`)
- `branchId`: String? (FK -> `Branch.id`, bắt buộc với nhân viên)
- `isActive`: Boolean (default: true)
- `createdAt`, `updatedAt`

### 3.4. `PasswordResetToken` (Khôi phục mật khẩu an toàn)
- `id`: String (PK)
- `userId`: String (FK -> `User.id`)
- `tokenHash`: String (Unique - Lưu hash của token, không lưu plain token)
- `expiresAt`: DateTime (Timestamptz)
- `usedAt`: DateTime? (Timestamptz)
- `createdAt`: DateTime

### 3.5. `CustomerProfile` (Hồ sơ khách hàng - Nguồn chuẩn chống trùng lặp)
- `id`: String (PK)
- `userId`: String? (Unique, FK -> `User.id` - Null nếu khách vãng lai chưa có tài khoản)
- `phone`: String (Unique - Chống trùng lặp khách hàng; đồng bộ với `User.phone` qua transaction khi liên kết)
- `fullName`: String
- `address`: String?
- `notes`: String?
- `createdAt`, `updatedAt`

### 3.6. `Service` (Dịch vụ & Bảng giá)
- `id`: String (PK)
- `branchId`: String (FK -> `Branch.id`)
- `name`: String
- `description`: String?
- `unit`: String (`kg`, `cái`, `lần`)
- `price`: Int (VNĐ, `CHECK (price >= 0)`)
- `minWeight`: Decimal(8,2)? (Cấu hình theo dịch vụ, null = không áp dụng)
- `roundingRule`: `RoundingRule` (default: `NONE`)
- `surcharge`: Int (default: 0 - Phụ phí mặc định)
- `isActive`: Boolean (default: true)
- `createdAt`, `updatedAt`

### 3.7. `Order` (Đơn hàng)
- `id`: String (PK)
- `orderCode`: String (Unique, vd: `LL6-20261203-0001`)
- `branchId`: String (FK -> `Branch.id`)
- `customerId`: String (FK -> `CustomerProfile.id`)
- `createdById`: String (FK -> `User.id`)
- `orderType`: `OrderType`
- `deliveryType`: `DeliveryType`
- `status`: `OrderStatus`
- `paymentStatus`: `PaymentStatus` (default: `UNPAID`)
- `pickupAddress`: String?
- `subtotal`: Int (default: 0)
- `deliveryFee`: Int (default: 0)
- `discount`: Int (default: 0)
- `totalAmount`: Int (default: 0, `subtotal + deliveryFee - discount`)
- `paidAmount`: Int (default: 0, `SUM(PAYMENT) - SUM(REFUND)`)
- `debtAmount`: Int (default: 0, `MAX(0, totalAmount - paidAmount)`)
- `notes`: String?
- `confirmedAt`: DateTime?
- `createdAt`, `updatedAt`
- **Index**: `@@index([branchId, status])`, `@@index([customerId, createdAt])`, `@@index([orderCode])`

### 3.8. `OrderItem` (Chi tiết dịch vụ - Snapshot đầy đủ)
- `id`: String (PK)
- `orderId`: String (FK -> `Order.id`)
- `serviceId`: String (FK -> `Service.id`)
- `serviceName`: String (Snapshot)
- `unit`: String (Snapshot)
- `unitPrice`: Int (Snapshot)
- `minWeight`: Decimal(8,2)? (Snapshot)
- `roundingRule`: `RoundingRule` (Snapshot)
- `surcharge`: Int (Snapshot, default: 0)
- `estimatedWeight`: Decimal(8,2)? (Khối lượng khách ước lượng khi đặt online)
- `actualWeight`: Decimal(8,2)? (Khối lượng cân thực tế tại cửa hàng)
- `billableWeight`: Decimal(8,2)? (Khối lượng tính tiền sau khi áp dụng `minWeight` & `roundingRule`)
- `subtotal`: Int (default: 0, `unitPrice * billableWeight + surcharge`)

### 3.9. `OrderStatusHistory` (Lịch sử trạng thái đơn hàng)
- `id`: String (PK)
- `orderId`: String (FK -> `Order.id`)
- `fromStatus`: `OrderStatus?`
- `toStatus`: `OrderStatus`
- `changedById`: String (FK -> `User.id`)
- `note`: String?
- `createdAt`: DateTime

### 3.10. `PaymentTransaction` (Giao dịch tài chính - Append-only)
- `id`: String (PK)
- `branchId`: String (FK -> `Branch.id`)
- `orderId`: String (FK -> `Order.id`)
- `shiftId`: String? (FK -> `CashShift.id`)
- `parentTransactionId`: String? (FK -> `PaymentTransaction.id` - Bắt buộc khi `type = REFUND` để liên kết giao dịch `PAYMENT` gốc)
- `type`: `TransactionType` (`PAYMENT` | `REFUND`)
- `method`: `PaymentMethod` (`CASH` | `BANK_TRANSFER`)
- `amount`: Int (`CHECK (amount > 0)`)
- `note`: String?
- `createdById`: String (FK -> `User.id`)
- `createdAt`: DateTime
- **Index**: `@@index([orderId, createdAt])`, `@@index([branchId, createdAt])`

### 3.11. `Expense` (Chi phí vận hành - Append-only)
- `id`: String (PK)
- `branchId`: String (FK -> `Branch.id`)
- `shiftId`: String? (FK -> `CashShift.id`)
- `category`: `ExpenseCategory`
- `amount`: Int (`CHECK (amount > 0)`)
- `method`: `PaymentMethod`
- `description`: String
- `incurredAt`: DateTime (Thời điểm phát sinh chi phí)
- `createdById`: String (FK -> `User.id`)
- `createdAt`: DateTime

### 3.12. `CashShift` & `CashAdjustment` (Sổ quỹ, Chốt ca & Điều chỉnh quỹ)
- `CashShift`:
  - `id` (PK), `branchId` (FK), `openedById` (FK), `closedById` (FK?), `openedAt`, `closedAt`
  - `openingCash`: Int (Tiền mặt đầu ca)
  - `cashIn`: Int? (Tổng thu tiền mặt)
  - `cashOut`: Int? (Tổng chi + hoàn tiền mặt)
  - `transferIn`: Int? (Tổng thu chuyển khoản)
  - `transferOut`: Int? (Tổng chi + hoàn tiền chuyển khoản)
  - `expectedCash`: Int? (`openingCash + cashIn - cashOut + netAdjustment`)
  - `actualCash`: Int? (Tiền mặt kiểm đếm thực tế)
  - `discrepancy`: Int? (`actualCash - expectedCash`)
  - `note`: String?, `isClosed`: Boolean
- `CashAdjustment` (Điều chỉnh quỹ có kiểm toán):
  - `id` (PK), `branchId` (FK), `shiftId` (FK -> `CashShift.id`), `amount`: Int (dương = tăng, âm = giảm), `reason`: String, `createdById` (FK), `createdAt`: DateTime

### 3.13. `DeliveryTask`, `DeliveryTaskHistory` & `OrderAddress` (Giao nhận & Địa chỉ bản đồ)
- `DeliveryTask`: `id` (PK), `orderId` (FK), `shipperId` (FK?), `assignedById` (FK?), `taskType` (`PICKUP` | `DELIVERY`), `address`, `status` (`DeliveryTaskStatus`), `attemptCount` (Int, default: 0), `failureReason` (String?), `completedAt`
- `DeliveryTaskHistory`: `id` (PK), `taskId` (FK -> `DeliveryTask.id`), `fromStatus`, `toStatus`, `changedById` (FK), `note`, `createdAt`
- `OrderAddress` (Lưu snapshot 2 địa điểm độc lập `PICKUP` và `DELIVERY` của đơn hàng):
  - `id` (PK), `orderId` (FK -> `Order.id`), `addressType` (`PICKUP` | `DELIVERY`), `@@unique([orderId, addressType])`
  - `fullAddress` (String), `street` (String?), `ward` (String?), `city` (String?)
  - `latitude` (`Decimal(10,7)`), `longitude` (`Decimal(10,7)`), `locationNotes` (String?)
  - `source` (`AddressLocationSource`), `gpsAccuracyMeters` (`Decimal(8,2)?`), `confirmedAt` (`Timestamptz`), `createdAt`, `updatedAt`

### 3.14. `Notification` & `AuditLog`
- `Notification`: `id` (PK), `userId` (FK -> `User.id`), `type` (`NotificationType`), `title`, `message`, `isRead` (Boolean), `relatedOrderId` (String?), `createdAt`
- `AuditLog`: `id` (PK), `branchId` (FK?), `actorId` (FK -> `User.id`), `action` (String), `entityType` (String), `entityId` (String), `oldData` (Json?), `newData` (Json?), `ipAddress` (String?), `createdAt`

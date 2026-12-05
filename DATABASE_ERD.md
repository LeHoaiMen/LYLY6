# DATABASE_ERD.md – SƠ ĐỒ QUAN HỆ THỰC THỂ (NÂNG CẤP)

```mermaid
erDiagram
    Branch ||--o{ User : "nhân viên"
    Branch ||--o{ Service : "dịch vụ"
    Branch ||--o{ Order : "đơn hàng"
    Branch ||--o{ PaymentTransaction : "giao dịch"
    Branch ||--o{ Expense : "chi phí"
    Branch ||--o{ CashShift : "ca làm việc"

    Role ||--o{ User : "gán vai trò"
    Role ||--o{ RolePermission : "có"
    Permission ||--o{ RolePermission : "thuộc"

    User ||--o| CustomerProfile : "liên kết"
    User ||--o{ PasswordResetToken : "khôi phục"
    User ||--o{ Notification : "nhận"
    User ||--o{ AuditLog : "thực hiện"

    CustomerProfile ||--o{ Order : "đặt"

    Order ||--|{ OrderItem : "chi tiết"
    Order ||--|{ OrderStatusHistory : "lịch sử"
    Order ||--o{ PaymentTransaction : "thanh toán"
    Order ||--o{ DeliveryTask : "giao nhận"
    Order ||--o{ OrderAddress : "địa chỉ bản đồ"

    Service ||--o{ OrderItem : "tham chiếu"

    PaymentTransaction ||--o{ PaymentTransaction : "hoàn tiền từ"

    CashShift ||--o{ PaymentTransaction : "gồm"
    CashShift ||--o{ Expense : "gồm"
    CashShift ||--o{ CashAdjustment : "điều chỉnh"

    DeliveryTask ||--|{ DeliveryTaskHistory : "lịch sử"
```

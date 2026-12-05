# ARCHITECTURE.md – KIẾN TRÚC TỔNG THỂ & CẤU TRÚC THƯ MỤC

## 1. Kiến trúc tổng thể
Hệ thống sử dụng kiến trúc **Modular Monolith** trên nền tảng **Next.js App Router**, triển khai serverless trên **Vercel**, kết nối tới **Neon PostgreSQL** thông qua **Prisma ORM**.

- **Single Backend & Database**: Website Khách hàng và Trang Quản trị nằm chung một codebase Next.js, dùng chung tầng nghiệp vụ (Services/Repositories) và cơ sở dữ liệu PostgreSQL.
- **Phân tách Route bằng Route Groups**:
  - `(public)` & `(customer)`: Giao diện Website khách hàng (SEO-friendly, SSR/ISR cho trang chủ/bảng giá, CSR/SSR cho đặt lịch & theo dõi đơn).
  - `(admin)`: Giao diện Trang quản trị (Dashboard, POS tạo đơn tại quầy, Quản lý quy trình, Sổ quỹ).
- **Tầng API & Server Actions**:
  - Sử dụng Next.js Route Handlers (`/api/...`) cho các endpoint RESTful chuẩn hóa (dễ mở rộng cho Mobile App hoặc Webhook sau này) kết hợp Server Components để tải dữ liệu an toàn.
  - Mọi request đi qua lớp Middleware/Guard kiểm tra Session (Auth) và Quyền hạn (RBAC).

## 2. Cấu trúc thư mục dự kiến
```text
d:\Projects\LyLy6\
├── prisma/
│   ├── schema.prisma          # Định nghĩa toàn bộ bảng, quan hệ, enum
│   ├── migrations/            # Lịch sử migration
│   └── seed.ts                # Dữ liệu khởi tạo (Role, Branch mặc định)
├── src/
│   ├── app/
│   │   ├── (public)/          # Trang chủ, Giới thiệu, Dịch vụ, Bảng giá, Liên hệ
│   │   ├── (customer)/        # Đăng nhập, Đăng ký, Đặt lịch, Lịch sử & Chi tiết đơn
│   │   ├── (admin)/           # Dashboard, Đơn hàng, Khách hàng, Quy trình, Sổ quỹ, Báo cáo
│   │   ├── api/               # REST API Route Handlers (/api/auth, /api/orders, ...)
│   │   ├── layout.tsx         # Root layout (Font, Theme, Toast, Metadata)
│   │   └── globals.css        # Tailwind CSS config
│   ├── components/
│   │   ├── ui/                # shadcn/ui components
│   │   ├── customer/          # Components riêng cho Website khách hàng
│   │   ├── admin/             # Components riêng cho Trang quản trị
│   │   └── shared/            # Components dùng chung (Badge trạng thái, Format tiền)
│   ├── lib/
│   │   ├── prisma.ts          # Singleton Prisma Client (tối ưu cho Serverless/Neon)
│   │   ├── auth.ts            # Cấu hình xác thực & Session
│   │   ├── rbac.ts            # Helper kiểm tra phân quyền phía Server
│   │   ├── format.ts          # Format VNĐ, ngày giờ Asia/Ho_Chi_Minh
│   │   └── validations/       # Zod schemas kiểm tra dữ liệu đầu vào
│   ├── services/              # Business Logic Layer (OrderService, PaymentService, ...)
│   └── types/                 # TypeScript interfaces/types dùng chung
├── public/                    # Hình ảnh tĩnh, logo
├── .env.example               # Mẫu biến môi trường (không chứa secret thật)
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

## 3. Kế hoạch triển khai lên Vercel & Neon (Dự kiến cho Giai đoạn sau)
1. **Neon PostgreSQL**:
   - Tạo project trên Neon (chọn region gần Việt Nam nhất như Singapore `ap-southeast-1` để giảm độ trễ).
   - Lấy `DATABASE_URL` (Pooled connection cho runtime) và `DIRECT_URL` (Direct connection cho Prisma Migrate).
2. **Vercel**:
   - Kết nối Git repository với Vercel.
   - Cấu hình Environment Variables trên Vercel: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`.
   - Build command: `prisma generate && next build`.
   - Chạy `prisma migrate deploy` trong quá trình CI/CD hoặc trước khi release bản mới.

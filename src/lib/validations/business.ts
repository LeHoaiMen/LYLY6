import { z } from "zod";

export const customerSchema = z.object({
  phone: z.string().trim().min(9, "Số điện thoại không hợp lệ").max(15),
  fullName: z.string().trim().min(2, "Họ tên phải có ít nhất 2 ký tự"),
  address: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const editCustomerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Họ tên phải có ít nhất 2 ký tự").max(100).optional(),
    phone: z.string().trim().min(9, "Số điện thoại không hợp lệ").max(15).optional(),
    address: z.string().trim().max(300, "Địa chỉ quá dài").optional(),
    notes: z.string().trim().max(500, "Ghi chú quá dài").optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Không có thông tin cần cập nhật");

export const createWalkInOrderSchema = z.object({
  customerPhoneSuffix: z.string().trim().regex(/^\d{3}$/, "Vui lòng nhập đúng 3 chữ số cuối điện thoại"),
  customerName: z.string().trim().min(2, "Tên khách hàng không hợp lệ"),
  customerAddress: z.string().trim().optional(),
  deliveryType: z.enum(["DROP_OFF", "PICKUP_DELIVERY"]).default("DROP_OFF"),
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        serviceId: z.string().min(1),
        actualWeight: z.coerce.number().positive("Khối lượng phải lớn hơn 0"),
      })
    )
    .min(1, "Đơn hàng phải có ít nhất 1 dịch vụ"),
});

// Chấp nhận số nguyên dương dưới dạng số hoặc chuỗi, từ chối số thập phân,
// số âm, 0, NaN, boolean và giá trị vượt quá giới hạn Int của Postgres.
const positiveIntegerAmount = z
  .union([z.string(), z.number()])
  .transform((value) => (typeof value === "string" ? value.trim() : value))
  .refine(
    (value) => typeof value === "number" || /^\d+$/.test(value),
    "Số tiền phải là số nguyên"
  )
  .transform((value) => (typeof value === "number" ? value : Number(value)))
  .refine(
    (value) => Number.isSafeInteger(value) && value > 0 && value <= 2147483647,
    "Số tiền phải là số nguyên dương hợp lệ"
  );

export const expenseSchema = z.object({
  amount: positiveIntegerAmount,
  note: z.string().trim().max(500, "Ghi chú quá dài").optional().default(""),
});

export const paymentSchema = z.object({
  orderId: z.string().min(1, "Thiếu mã đơn hàng"),
  type: z.enum(["PAYMENT", "REFUND"]).default("PAYMENT"),
  method: z.enum(["CASH", "BANK_TRANSFER"]),
  amount: z.coerce.number().int().positive("Số tiền phải lớn hơn 0"),
  parentTransactionId: z.string().optional(),
  note: z.string().trim().optional(),
});


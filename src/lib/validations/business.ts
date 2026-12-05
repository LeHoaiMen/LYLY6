import { z } from "zod";

export const customerSchema = z.object({
  phone: z.string().trim().min(9, "Số điện thoại không hợp lệ").max(15),
  fullName: z.string().trim().min(2, "Họ tên phải có ít nhất 2 ký tự"),
  address: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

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

export const paymentSchema = z.object({
  orderId: z.string().min(1, "Thiếu mã đơn hàng"),
  type: z.enum(["PAYMENT", "REFUND"]).default("PAYMENT"),
  method: z.enum(["CASH", "BANK_TRANSFER"]),
  amount: z.coerce.number().int().positive("Số tiền phải lớn hơn 0"),
  parentTransactionId: z.string().optional(),
  note: z.string().trim().optional(),
});


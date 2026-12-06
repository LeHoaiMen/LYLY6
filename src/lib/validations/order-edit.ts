import { z } from "zod";

/**
 * Chỉ nhận các trường được phép sửa. Không nhận totalAmount/paidAmount,
 * paymentStatus, status hay giá dịch vụ hiện tại từ frontend.
 */
export const editOrderSchema = z
  .object({
    notes: z.string().trim().max(1000, "Ghi chú quá dài").optional(),
    customerFullName: z.string().trim().min(2, "Họ tên không hợp lệ").max(100).optional(),
    customerAddress: z.string().trim().max(300, "Địa chỉ quá dài").optional(),
    items: z
      .array(
        z.object({
          id: z.string().min(1),
          actualWeight: z.number().finite().positive("Khối lượng phải lớn hơn 0"),
        })
      )
      .min(1, "Đơn phải có ít nhất 1 dịch vụ")
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Không có thông tin cần cập nhật");

export type EditOrderInput = z.infer<typeof editOrderSchema>;

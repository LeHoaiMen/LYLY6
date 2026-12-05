import { z } from "zod";

const orderLocationSchema = z
  .object({
    fullAddress: z.string().trim().min(5, "Vui lòng nhập địa chỉ đầy đủ"),
    latitude: z.number().finite().min(-90).max(90).nullable().optional(),
    longitude: z.number().finite().min(-180).max(180).nullable().optional(),
    locationNotes: z.string().trim().max(500).optional(),
    source: z.enum(["SEARCH", "PIN_DRAG", "GPS", "MANUAL"]).default("MANUAL"),
    gpsAccuracyMeters: z.number().finite().nonnegative().nullable().optional(),
  })
  .superRefine((location, ctx) => {
    const hasLatitude = location.latitude !== null && location.latitude !== undefined;
    const hasLongitude = location.longitude !== null && location.longitude !== undefined;
    if (hasLatitude !== hasLongitude) {
      ctx.addIssue({
        code: "custom",
        message: "Tọa độ latitude và longitude phải được gửi cùng nhau",
      });
    }
  });

export const onlineOrderSchema = z.object({
  deliveryType: z.enum(["DROP_OFF", "PICKUP_DELIVERY"]),
  pickupAddress: z.string().trim().optional(),
  pickupLocation: orderLocationSchema.optional(),
  deliveryLocation: orderLocationSchema.optional(),
  notes: z.string().trim().optional(),
  serviceIds: z.array(z.string().min(1)).min(1, "Vui lòng chọn ít nhất 1 dịch vụ"),
});

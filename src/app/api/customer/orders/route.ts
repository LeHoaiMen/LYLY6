import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, AuthError } from "@/lib/auth/rbac";
import { onlineOrderSchema } from "@/lib/validations/online-order";
import { apiErrorMessage } from "@/lib/db/error-message";
import { sendNewOrderPush } from "@/lib/push/send";
import {
  deletedAtFilter,
  locationNonceReady,
  orderOmit,
  softDeleteReady,
} from "@/lib/db/soft-delete-compat";
import {
  consumeLocationNonce,
  validateConfirmationForOrder,
  verifyLocationConfirmationToken,
  type LocationConfirmationTokenResult,
} from "@/lib/maps/location-confirmation";

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `LL6-${y}${m}${d}-${rand}`;
}

function addressDataFromConfirmation(result: LocationConfirmationTokenResult) {
  return {
    fullAddress: result.payload.fullAddress,
    latitude: result.payload.latitude,
    longitude: result.payload.longitude,
    locationNotes: result.payload.locationNotes ?? null,
    source: result.payload.source,
    gpsAccuracyMeters: result.payload.gpsAccuracyMeters ?? null,
  };
}

export async function GET() {
  try {
    const user = await requireRole(["CUSTOMER"]);
    const ready = await softDeleteReady();
    if (!user.customerProfileId) {
      return NextResponse.json({ orders: [] });
    }

    const orders = await prisma.order.findMany({
      where: { customerId: user.customerProfileId, ...deletedAtFilter(ready) },
      include: {
        items: true,
        processing: {
          include: {
            history: {
              where: { isPublic: true },
              orderBy: { createdAt: "desc" },
            },
          },
        },
        deliveryTasks: {
          select: { taskType: true, status: true, address: true },
        },
      },
      orderBy: { createdAt: "desc" },
      omit: orderOmit(ready),
    });

    return NextResponse.json({ orders });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải lịch sử đơn hàng" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(["CUSTOMER"]);
    if (!user.customerProfileId) {
      return NextResponse.json(
        { error: "Không tìm thấy hồ sơ khách hàng" },
        { status: 400 }
      );
    }

    const parsed = onlineOrderSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }
    const data = parsed.data;

    const branch = await prisma.branch.findUnique({
      where: { code: "LL6-CT01" },
      select: { id: true },
    });
    if (!branch) {
      return NextResponse.json({ error: "Không tìm thấy chi nhánh" }, { status: 400 });
    }

    const uniqueServiceIds = Array.from(new Set(data.serviceIds));
    const services = await prisma.service.findMany({
      where: { id: { in: uniqueServiceIds }, isActive: true },
    });
    if (services.length !== uniqueServiceIds.length) {
      return NextResponse.json(
        { error: "Một hoặc nhiều dịch vụ không hợp lệ hoặc đã ngừng cung cấp" },
        { status: 400 }
      );
    }

    const now = new Date();
    let locationConfirmation: LocationConfirmationTokenResult | null = null;

    if (data.deliveryType === "PICKUP_DELIVERY") {
      if (!(await locationNonceReady())) {
        return NextResponse.json(
          { error: "Tính năng nhận/giao tận nhà chưa sẵn sàng. Vui lòng chọn mang đồ đến cửa hàng." },
          { status: 503 }
        );
      }
      const bookingSessionId = data.bookingSessionId!;
      // Chỉ một bằng chứng cho cả địa chỉ lấy và giao (hai địa chỉ cùng vị trí).
      const token = data.locationConfirmationToken ?? data.pickupConfirmationToken!;
      const result = await verifyLocationConfirmationToken(token);

      const error = validateConfirmationForOrder(
        token,
        result,
        "PICKUP",
        user.id,
        bookingSessionId,
        {
          fullAddress: data.pickupLocation!.fullAddress,
          latitude: data.pickupLocation!.latitude ?? null,
          longitude: data.pickupLocation!.longitude ?? null,
        }
      );
      if (error) return NextResponse.json({ error }, { status: 400 });

      locationConfirmation = result;
    }

    const order = await prisma.$transaction(async (tx) => {
      if (locationConfirmation) {
        const consumed = await consumeLocationNonce(tx, locationConfirmation.payload, now);
        if (!consumed) {
          throw new AuthError(
            "Vị trí đã được sử dụng hoặc hết hạn. Vui lòng xác nhận lại.",
            409
          );
        }
      }

      const sharedAddress = locationConfirmation
        ? addressDataFromConfirmation(locationConfirmation)
        : null;
      const sharedConfirmedAt = locationConfirmation
        ? new Date(locationConfirmation.issuedAt * 1000)
        : null;

      return tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          branchId: branch.id,
          customerId: user.customerProfileId!,
          createdById: user.id,
          orderType: "ONLINE",
          deliveryType: data.deliveryType,
          status: "PENDING_CONFIRMATION",
          paymentStatus: "UNPAID",
          pickupAddress: sharedAddress?.fullAddress ?? null,
          notes: data.notes,
          items: {
            create: services.map((svc) => ({
              serviceId: svc.id,
              serviceName: svc.name,
              unit: svc.unit,
              unitPrice: svc.price,
              minWeight: svc.minWeight,
              roundingRule: svc.roundingRule,
              surcharge: svc.surcharge,
              requiresDrying: svc.requiresDrying,
              estimatedWeight: null,
              actualWeight: null,
              billableWeight: null,
              subtotal: 0,
            })),
          },
          processing: {
            create: {
              status: "WAITING_FOR_WASH",
              requiresDrying: services.some((service) => service.requiresDrying),
              updatedById: user.id,
              history: {
                create: {
                  fromStatus: null,
                  toStatus: "WAITING_FOR_WASH",
                  changedById: user.id,
                  note: "Đã tiếp nhận yêu cầu đặt lịch",
                  isPublic: true,
                },
              },
            },
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "PENDING_CONFIRMATION",
              changedById: user.id,
              note: "Khách hàng đặt lịch trực tuyến (chờ cân đo thực tế)",
            },
          },
          ...(sharedAddress && sharedConfirmedAt
            ? {
                // Một vị trí được xác nhận → lưu cho cả hai loại địa chỉ.
                addresses: {
                  create: [
                    {
                      ...sharedAddress,
                      addressType: "PICKUP" as const,
                      confirmedAt: sharedConfirmedAt,
                    },
                    {
                      ...sharedAddress,
                      addressType: "DELIVERY" as const,
                      confirmedAt: sharedConfirmedAt,
                    },
                  ],
                },
                deliveryTasks: {
                  create: {
                    taskType: "PICKUP" as const,
                    address: sharedAddress.fullAddress,
                    status: "PENDING" as const,
                  },
                },
              }
            : {}),
        },
        include: { items: true },
        omit: { deletedAt: true },
      });
    });

    // Push là bước phụ: lỗi ở đây KHÔNG làm đơn đặt hàng thất bại.
    await sendNewOrderPush(order.id).catch((error) =>
      console.error("[customer/orders] push skipped:", error)
    );

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[customer/orders] create failed:", err);
    return NextResponse.json(
      { error: apiErrorMessage(err, "Không thể đặt lịch lúc này") },
      { status: 500 }
    );
  }
}

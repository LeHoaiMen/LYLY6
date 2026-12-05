import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole, AuthError } from "@/lib/auth/rbac";
import { onlineOrderSchema } from "@/lib/validations/online-order";

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `LL6-${y}${m}${d}-${rand}`;
}

export async function GET() {
  try {
    const user = await requireRole(["CUSTOMER"]);
    if (!user.customerProfileId) {
      return NextResponse.json({ orders: [] });
    }

    const orders = await prisma.order.findMany({
      where: { customerId: user.customerProfileId },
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

    const body = await request.json();
    const parsed = onlineOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    // Tạm thời vô hiệu hóa giao nhận tận nhà: backend chưa có cơ chế xác thực
    // vị trí bền vững (token/nonce). Không tạo đơn với tọa độ chưa được xác minh.
    // Luồng mang đồ đến cửa hàng (DROP_OFF) không cần địa chỉ vẫn hoạt động bình thường.
    if (parsed.data.deliveryType === "PICKUP_DELIVERY") {
      return NextResponse.json(
        {
          error:
            "Hiện chưa hỗ trợ nhận và giao tận nhà. Vui lòng chọn mang đồ đến cửa hàng hoặc liên hệ cửa hàng để được hỗ trợ.",
        },
        { status: 400 }
      );
    }

    const deliveryType: string = parsed.data.deliveryType;
    const pickupAddress =
      parsed.data.pickupLocation?.fullAddress ?? parsed.data.pickupAddress;
    if (
      deliveryType === "PICKUP_DELIVERY" &&
      (!pickupAddress || pickupAddress.length < 5)
    ) {
      return NextResponse.json(
        { error: "Vui lòng nhập địa chỉ lấy/giao đồ tận nhà" },
        { status: 400 }
      );
    }

    const branch = await prisma.branch.findUnique({
      where: { code: "LL6-CT01" },
      select: { id: true },
    });

    if (!branch) {
      return NextResponse.json({ error: "Không tìm thấy chi nhánh" }, { status: 400 });
    }

    const uniqueServiceIds = Array.from(new Set(parsed.data.serviceIds));
    const services = await prisma.service.findMany({
      where: { id: { in: uniqueServiceIds }, isActive: true },
    });

    if (services.length !== uniqueServiceIds.length) {
      return NextResponse.json(
        { error: "Một hoặc nhiều dịch vụ không hợp lệ hoặc đã ngừng cung cấp" },
        { status: 400 }
      );
    }

    const pickupLocation =
      parsed.data.pickupLocation ??
      (parsed.data.pickupAddress
        ? {
            fullAddress: parsed.data.pickupAddress,
            latitude: null,
            longitude: null,
            locationNotes: undefined,
            source: "MANUAL" as const,
            gpsAccuracyMeters: null,
          }
        : null);
    const deliveryLocation = parsed.data.deliveryLocation ?? pickupLocation;
    if (
      deliveryType === "PICKUP_DELIVERY" &&
      (!pickupLocation || pickupLocation.latitude === null || pickupLocation.longitude === null ||
        !deliveryLocation || deliveryLocation.latitude === null || deliveryLocation.longitude === null)
    ) {
      return NextResponse.json({ error: "Vui lòng chọn tọa độ lấy và giao hàng trên bản đồ" }, { status: 400 });
    }

    const order = await prisma.$transaction(async (tx) => {
      return tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          branchId: branch.id,
          customerId: user.customerProfileId!,
          createdById: user.id,
          orderType: "ONLINE",
          deliveryType: parsed.data.deliveryType,
          status: "PENDING_CONFIRMATION",
          paymentStatus: "UNPAID",
          pickupAddress:
            deliveryType === "PICKUP_DELIVERY"
              ? pickupLocation?.fullAddress
              : null,
          notes: parsed.data.notes,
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
          ...(parsed.data.deliveryType === "PICKUP_DELIVERY" && pickupLocation && deliveryLocation
            ? {
                addresses: {
                  create: [
                    { ...pickupLocation, addressType: "PICKUP" as const },
                    { ...deliveryLocation, addressType: "DELIVERY" as const },
                  ].map((location) => ({
                    addressType: location.addressType,
                    fullAddress: location.fullAddress,
                    latitude: location.latitude ?? null,
                    longitude: location.longitude ?? null,
                    locationNotes: location.locationNotes || null,
                    source: location.source,
                    gpsAccuracyMeters: location.gpsAccuracyMeters ?? null,
                    confirmedAt: new Date(),
                  })),
                },
              }
            : {}),
          ...(parsed.data.deliveryType === "PICKUP_DELIVERY" &&
          pickupLocation
            ? {
                deliveryTasks: {
                  create: {
                    taskType: "PICKUP",
                    address: pickupLocation.fullAddress,
                    status: "PENDING",
                  },
                },
              }
            : {}),
        },
        include: { items: true },
      });
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Không thể đặt lịch lúc này" }, { status: 500 });
  }
}

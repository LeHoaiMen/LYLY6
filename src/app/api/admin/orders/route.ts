import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requirePermission, AuthError } from "@/lib/auth/rbac";
import { createWalkInOrderSchema } from "@/lib/validations/business";
import { calculateBillableWeight, calculateItemSubtotal } from "@/lib/pricing";
import { removeVietnameseDiacritics } from "@/lib/text";
import { CUSTOMER_SELECT } from "@/lib/db/record-select";
import { apiErrorMessage } from "@/lib/db/error-message";
import { sendNewOrderPush } from "@/lib/push/send";
import {
  ORDER_STATUS_BY_PROCESSING_DISPLAY,
  PROCESSING_STORED_BY_DISPLAY,
  type ProcessingDisplayStatus,
} from "@/lib/orders/processing";
import {
  deletedAtFilter,
  orderOmit,
  softDeleteReady,
} from "@/lib/db/soft-delete-compat";

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `LL6-${y}${m}${d}-${rand}`;
}

export async function GET(request: Request) {
  try {
    const user = await requirePermission("order:read_branch");
    const ready = await softDeleteReady();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim();
    const date = searchParams.get("date"); // YYYY-MM-DD
    const processingParam = searchParams.get("processing");
    const processingFilter =
      processingParam === "PENDING" ||
      processingParam === "WASHING" ||
      processingParam === "COMPLETED"
        ? (processingParam as ProcessingDisplayStatus)
        : null;
    const archived = searchParams.get("archived") === "1";
    if (archived && !ready) {
      return NextResponse.json(
        { error: "Tính năng lưu trữ chưa sẵn sàng; cần áp dụng migration deletedAt" },
        { status: 503 }
      );
    }

    let dateFilter: { gte?: Date; lte?: Date } | undefined;
    if (date) {
      const start = new Date(`${date}T00:00:00+07:00`);
      const end = new Date(`${date}T23:59:59.999+07:00`);
      if (!Number.isNaN(start.getTime())) {
        dateFilter = { gte: start, lte: end };
      }
    }

    // Tìm theo tên khách hàng không dấu (vd. "le hoai men" khớp "lê hoài mến").
    let customerIdsMatchingName: string[] = [];
    if (q) {
      const normalizedQ = removeVietnameseDiacritics(q);
      const customers = await prisma.customerProfile.findMany({
        select: { id: true, fullName: true },
      });
      customerIdsMatchingName = customers
        .filter((customer) =>
          removeVietnameseDiacritics(customer.fullName).includes(normalizedQ)
        )
        .map((customer) => customer.id);
    }

    const conditions: Prisma.OrderWhereInput[] = [];
    if (status && status !== "ALL") conditions.push({ status: status as never });
    if (dateFilter) conditions.push({ createdAt: dateFilter });
    if (q) {
      conditions.push({
        OR: [
          { orderCode: { contains: q, mode: "insensitive" } },
          { customer: { fullName: { contains: q, mode: "insensitive" } } },
          { customerId: { in: customerIdsMatchingName } },
          { customerPhoneSuffix: { contains: q } },
          { customer: { phone: { contains: q } } },
        ],
      });
    }
    if (processingFilter) {
      conditions.push({
        OR: [
          { processing: { status: { in: PROCESSING_STORED_BY_DISPLAY[processingFilter] } } },
          {
            processing: { is: null },
            status: { in: ORDER_STATUS_BY_PROCESSING_DISPLAY[processingFilter] as never[] },
          },
        ],
      });
    }

    const orders = await prisma.order.findMany({
      where: {
        ...(user.branchId ? { branchId: user.branchId } : {}),
        ...deletedAtFilter(ready, archived),
        ...(conditions.length > 0 ? { AND: conditions } : {}),
      },
      include: {
        customer: { select: { fullName: true, phone: true } },
        items: true,
        processing: { select: { status: true, requiresDrying: true, updatedAt: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      omit: orderOmit(ready),
    });

    return NextResponse.json({ orders });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Lỗi tải danh sách đơn hàng" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("order:create_walkin");
    const body = await request.json();
    const parsed = createWalkInOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const branchId =
      user.branchId ??
      (await prisma.branch.findUnique({ where: { code: "LL6-CT01" }, select: { id: true } }))?.id;

    if (!branchId) {
      return NextResponse.json({ error: "Không tìm thấy chi nhánh" }, { status: 400 });
    }

    const serviceIds = parsed.data.items.map((i) => i.serviceId);
    const services = await prisma.service.findMany({
      where: { id: { in: serviceIds }, isActive: true },
    });

    if (services.length !== new Set(serviceIds).size) {
      return NextResponse.json(
        { error: "Một hoặc nhiều dịch vụ không tồn tại hoặc đã ngừng" },
        { status: 400 }
      );
    }

    const serviceMap = new Map(services.map((s) => [s.id, s]));

    const order = await prisma.$transaction(async (tx) => {
      // Walk-in identification is per order: the suffix is not a full phone and
      // must never be used to merge/link customer accounts.
      const customer = await tx.customerProfile.create({
        data: {
          phone: null,
          fullName: parsed.data.customerName,
          address: parsed.data.customerAddress,
        },
        select: CUSTOMER_SELECT,
      });

      let subtotal = 0;
      const orderItemsData = parsed.data.items.map((item) => {
        const svc = serviceMap.get(item.serviceId)!;
        const minWeight = svc.minWeight ? Number(svc.minWeight) : null;
        const billable = calculateBillableWeight(
          item.actualWeight,
          minWeight,
          svc.roundingRule
        );
        const itemSub = calculateItemSubtotal(billable, svc.price, svc.surcharge);
        subtotal += itemSub;

        return {
          serviceId: svc.id,
          serviceName: svc.name,
          unit: svc.unit,
          unitPrice: svc.price,
          minWeight: svc.minWeight,
          roundingRule: svc.roundingRule,
          surcharge: svc.surcharge,
          requiresDrying: svc.requiresDrying,
          actualWeight: item.actualWeight,
          billableWeight: billable,
          subtotal: itemSub,
        };
      });

      return tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          branchId,
          customerId: customer.id,
          customerPhoneSuffix: parsed.data.customerPhoneSuffix,
          createdById: user.id,
          orderType: "WALK_IN",
          deliveryType: parsed.data.deliveryType,
          status: "RECEIVED",
          paymentStatus: "UNPAID",
          subtotal,
          totalAmount: subtotal,
          paidAmount: 0,
          debtAmount: subtotal,
          notes: parsed.data.notes,
          confirmedAt: new Date(),
          items: { create: orderItemsData },
          processing: {
            create: {
              status: "WAITING_FOR_WASH",
              requiresDrying: orderItemsData.some((item) => item.requiresDrying),
              updatedById: user.id,
              history: {
                create: {
                  fromStatus: null,
                  toStatus: "WAITING_FOR_WASH",
                  changedById: user.id,
                  note: "Tiếp nhận đơn tại quầy",
                },
              },
            },
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "RECEIVED",
              changedById: user.id,
              note: "Tạo đơn tại quầy",
            },
          },
        },
        omit: { deletedAt: true },
        include: {
          items: true,
          customer: {
            select: {
              id: true,
              userId: true,
              phone: true,
              fullName: true,
              address: true,
              notes: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
      });
    });

    await sendNewOrderPush(order.id).catch((error) =>
      console.error("[admin/orders] push skipped:", error)
    );

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/orders] create failed:", err);
    return NextResponse.json(
      { error: apiErrorMessage(err, "Không thể tạo đơn hàng") },
      { status: 500 }
    );
  }
}

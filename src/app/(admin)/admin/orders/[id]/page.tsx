import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { formatOrderPlacedAt, formatVND } from "@/lib/format";
import { orderStatusLabel } from "@/lib/orders/status-labels";
import { OrderPaymentSection } from "@/components/admin/OrderPaymentSection";
import {
  getBranchScope,
  orderWhereForBranch,
} from "@/lib/auth/access-policies";
import { AuthError, requirePermission } from "@/lib/auth/rbac";
import { assertOrderDetailRole } from "@/lib/auth/access-policies";
import { OrderLocationSection } from "@/components/admin/OrderLocationSection";
import { buildOrderLocationSnapshots } from "@/lib/maps/order-locations";
import { OrderProcessingSection } from "@/components/admin/OrderProcessingSection";
import { processingStatusFromLegacyOrder } from "@/lib/orders/processing";
import { BackLink } from "@/components/ui/back-link";
import { OrderEditSection } from "@/components/admin/OrderEditSection";
import { OrderArchiveControl } from "@/components/admin/OrderArchiveControl";
import { orderOmit, softDeleteReady } from "@/lib/db/soft-delete-compat";

export const instant = false;

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let order;
  try {
    const user = await requirePermission("order:read_branch");
    assertOrderDetailRole(user);
    const branchId = getBranchScope(user);
    const ready = await softDeleteReady();
    order = await prisma.order.findFirst({
      where: orderWhereForBranch(id, branchId),
      include: {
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
        items: true,
        statusHistory: {
          include: { changedBy: { select: { fullName: true } } },
          orderBy: { createdAt: "desc" },
        },
        paymentTransactions: {
          include: { createdBy: { select: { fullName: true } } },
          orderBy: { createdAt: "desc" },
        },
        addresses: { orderBy: { addressType: "asc" } },
        processing: {
          include: {
            history: {
              include: { changedBy: { select: { fullName: true } } },
              orderBy: { createdAt: "desc" },
            },
          },
        },
        deliveryTasks: { select: { taskType: true, address: true } },
      },
      omit: orderOmit(ready),
    });
  } catch (error) {
    if (error instanceof AuthError) notFound();
    throw error;
  }

  if (!order) {
    notFound();
  }

  const requiresDrying = order.processing?.requiresDrying ?? order.items.some((item) => item.requiresDrying);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <BackLink href="/admin/orders">Quay lại danh sách đơn</BackLink>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Đơn hàng {order.orderCode}
          </h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {order.deletedAt && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-700 border border-amber-200">
              Đã lưu trữ lúc {order.deletedAt.toLocaleString("vi-VN")}
            </span>
          )}
          <span className="rounded-full bg-sky-50 px-3 py-1 text-sm font-medium text-sky-700 border border-sky-200">
            {orderStatusLabel(order.status)}
          </span>
          <OrderArchiveControl
            orderId={order.id}
            orderCode={order.orderCode}
            deletedAt={order.deletedAt}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-sm">
        <h2 className="font-semibold text-slate-900 text-base">Thông tin khách hàng</h2>
        <p><span className="text-slate-500">Họ tên:</span> {order.customer.fullName}</p>
        <p><span className="text-slate-500">SĐT:</span> {order.customer.phone ?? (order.customerPhoneSuffix ? `Khách tại quầy · ***${order.customerPhoneSuffix}` : "Chưa cung cấp")}</p>
        <p><span className="text-slate-500">Địa chỉ:</span> {order.customer.address ?? "—"}</p>
        <p><span className="text-slate-500">Ghi chú:</span> {order.notes ?? "—"}</p>
        <p>
          <span className="text-slate-500">Thời gian đặt đơn:</span>{" "}
          <time dateTime={order.createdAt.toISOString()}>
            {formatOrderPlacedAt(order.createdAt, true)}
          </time>
        </p>
      </div>

      <OrderEditSection
        orderId={order.id}
        disabled={Boolean(order.deletedAt)}
        status={order.status}
        notes={order.notes}
        customerName={order.customer.fullName}
        customerAddress={order.customer.address}
        customerLocked={Boolean(order.customer.phone || order.customer.userId)}
        deliveryFee={order.deliveryFee}
        discount={order.discount}
        totalAmount={order.totalAmount}
        paidAmount={order.paidAmount}
        items={order.items.map((item) => ({
          id: item.id,
          serviceName: item.serviceName,
          unit: item.unit,
          unitPrice: item.unitPrice,
          minWeight: item.minWeight === null ? null : Number(item.minWeight),
          roundingRule: item.roundingRule,
          surcharge: item.surcharge,
          actualWeight: item.actualWeight === null ? null : item.actualWeight.toString(),
        }))}
      />

      <OrderLocationSection
        locations={buildOrderLocationSnapshots({
          addresses: order.addresses,
          pickupAddress: order.pickupAddress,
          notes: order.notes,
          deliveryTasks: order.deliveryTasks,
        })}
      />

      <OrderProcessingSection
        orderId={order.id}
        disabled={Boolean(order.deletedAt)}
        requiresDrying={requiresDrying}
        initialStatus={order.processing?.status ?? processingStatusFromLegacyOrder(order.status, requiresDrying)}
        initialHistory={order.processing?.history.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
        })) ?? []}
        deliveryFee={order.deliveryFee}
        discount={order.discount}
        paidAmount={order.paidAmount}
        initialWeights={Object.fromEntries(
          order.items.map((item) => [
            item.id,
            item.actualWeight === null ? null : item.actualWeight.toString(),
          ])
        )}
        items={order.items.map((item) => ({
          id: item.id,
          serviceName: item.serviceName,
          unit: item.unit,
          unitPrice: item.unitPrice,
          minWeight: item.minWeight === null ? null : Number(item.minWeight),
          roundingRule: item.roundingRule,
          surcharge: item.surcharge,
        }))}
      />

      <OrderPaymentSection
        orderId={order.id}
        disabled={Boolean(order.deletedAt)}
        totalAmount={order.totalAmount}
        paidAmount={order.paidAmount}
        debtAmount={order.debtAmount}
        paymentStatus={order.paymentStatus}
        transactions={order.paymentTransactions.map((t) => ({
          id: t.id,
          type: t.type,
          method: t.method,
          amount: t.amount,
          note: t.note,
          createdAt: t.createdAt.toISOString(),
          createdBy: t.createdBy,
        }))}
      />

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900 mb-3">Chi tiết dịch vụ</h2>
        <div className="divide-y divide-slate-200 text-sm">
          {order.items.map((item) => (
            <div key={item.id} className="py-2.5 flex justify-between">
              <div>
                <div className="font-medium text-slate-900">{item.serviceName}</div>
                <div className="text-xs text-slate-500">
                  {Number(item.actualWeight ?? 0)} {item.unit} × {formatVND(item.unitPrice)}
                </div>
              </div>
              <div className="font-medium text-slate-900">{formatVND(item.subtotal)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-slate-900 mb-3">Lịch sử trạng thái</h2>
        <div className="space-y-2 text-sm">
          {order.statusHistory.map((h) => (
            <div key={h.id} className="flex justify-between text-slate-600">
              <span>
                {h.fromStatus ? `${orderStatusLabel(h.fromStatus)} → ` : ""}
                <strong className="text-slate-900">{orderStatusLabel(h.toStatus)}</strong>
                {h.note ? ` (${h.note})` : ""}
              </span>
              <span className="text-xs text-slate-500">
                {h.changedBy.fullName} · {new Date(h.createdAt).toLocaleString("vi-VN")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

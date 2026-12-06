import { prisma } from "@/lib/db/prisma";
import { configureWebPush, webpush } from "./vapid";

const NEW_ORDER_PAYLOAD = JSON.stringify({
  title: "Ly Ly Shop",
  body: "Ting ting! Bạn có đơn hàng mới từ Ly Ly Shop! Vui lòng kiểm tra đơn hàng nhé!",
  icon: "/brand/lyly6-logo.jpg",
  badge: "/brand/lyly6-logo.jpg",
  data: { url: "/admin/orders" },
  vibrate: [200, 100, 200],
});

const TEST_PAYLOAD = JSON.stringify({
  title: "Ly Ly Shop",
  body: "Thông báo thử: hệ thống Web Push đã hoạt động.",
  icon: "/brand/lyly6-logo.jpg",
  badge: "/brand/lyly6-logo.jpg",
  data: { url: "/admin/orders" },
  vibrate: [200, 100, 200],
});

export interface PushResult {
  sent: number;
  failed: number;
  skipped?: boolean;
  duplicate?: boolean;
}

function failureStatus(error: unknown): number | undefined {
  const status = (error as { statusCode?: unknown })?.statusCode;
  return typeof status === "number" ? status : undefined;
}

async function deliver(
  subscriptions: Array<{ id: string; endpoint: string; p256dh: string; auth: string }>,
  payload: string
): Promise<{ sent: number; failed: number; expired: string[] }> {
  let sent = 0;
  let failed = 0;
  const expired: string[] = [];
  for (const subscription of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        payload
      );
      sent += 1;
    } catch (error) {
      failed += 1;
      const status = failureStatus(error);
      if (status === 404 || status === 410) expired.push(subscription.id);
      console.error("[web-push] send failed:", status ?? "unknown");
    }
  }
  return { sent, failed, expired };
}

/** Gửi cho mọi ADMIN đã đăng ký; mỗi orderId chỉ có một bản ghi delivery. */
export async function sendNewOrderPush(orderId: string): Promise<PushResult> {
  try {
    if (!configureWebPush()) return { sent: 0, failed: 0, skipped: true };
  } catch (error) {
    console.error("[web-push] invalid configuration:", error);
    return { sent: 0, failed: 0, skipped: true };
  }

  let delivery;
  try {
    delivery = await prisma.webPushDelivery.create({ data: { orderId } });
  } catch (error) {
    if ((error as { code?: unknown })?.code === "P2002") {
      return { sent: 0, failed: 0, duplicate: true };
    }
    console.error("[web-push] delivery ledger failed:", error);
    return { sent: 0, failed: 0 };
  }

  try {
    const subscriptions = await prisma.webPushSubscription.findMany({
      where: {
        isActive: true,
        user: { isActive: true, role: { code: "ADMIN" } },
      },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });
    const result = await deliver(subscriptions, NEW_ORDER_PAYLOAD);
    if (result.expired.length > 0) {
      await prisma.webPushSubscription.updateMany({
        where: { id: { in: result.expired } },
        data: { isActive: false, lastFailureAt: new Date() },
      });
    }
    await prisma.webPushDelivery.update({
      where: { id: delivery.id },
      data: {
        status: result.sent > 0 ? "SENT" : result.failed > 0 ? "FAILED" : "NO_SUBSCRIBER",
        attempts: 1,
        sentAt: result.sent > 0 ? new Date() : null,
      },
    });
    return { sent: result.sent, failed: result.failed };
  } catch (error) {
    console.error("[web-push] sendNewOrderPush failed:", error);
    await prisma.webPushDelivery
      .update({
        where: { id: delivery.id },
        data: { status: "ERROR", attempts: 1, error: String(error).slice(0, 300) },
      })
      .catch(() => undefined);
    return { sent: 0, failed: 0 };
  }
}

/** Gửi thông báo thử cho chính ADMIN đang đăng nhập. */
export async function sendTestPush(userId: string): Promise<PushResult> {
  try {
    if (!configureWebPush()) return { sent: 0, failed: 0, skipped: true };
    const subscriptions = await prisma.webPushSubscription.findMany({
      where: { userId, isActive: true },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });
    const result = await deliver(subscriptions, TEST_PAYLOAD);
    if (result.expired.length > 0) {
      await prisma.webPushSubscription.updateMany({
        where: { id: { in: result.expired } },
        data: { isActive: false, lastFailureAt: new Date() },
      });
    }
    return { sent: result.sent, failed: result.failed };
  } catch (error) {
    console.error("[web-push] sendTestPush failed:", error);
    return { sent: 0, failed: 0 };
  }
}

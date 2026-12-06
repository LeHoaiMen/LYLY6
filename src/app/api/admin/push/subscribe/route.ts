import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";

const schema = z.object({
  endpoint: z.string().url("Endpoint không hợp lệ"),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  deviceLabel: z.string().trim().max(80).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireRole(["ADMIN"]);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Đăng ký không hợp lệ" },
        { status: 400 }
      );
    }

    const { endpoint, keys, deviceLabel } = parsed.data;
    const userAgent = request.headers.get("user-agent")?.slice(0, 200) ?? null;
    const data = {
      userId: user.id,
      p256dh: keys.p256dh,
      auth: keys.auth,
      deviceLabel: deviceLabel ?? null,
      userAgent,
      isActive: true,
      lastFailureAt: null,
    };

    const subscription = await prisma.webPushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, ...data },
      update: data,
      select: { id: true, deviceLabel: true, isActive: true },
    });

    return NextResponse.json({ subscription }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể đăng ký thiết bị" }, { status: 500 });
  }
}

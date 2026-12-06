import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { locationNonceReady } from "@/lib/db/soft-delete-compat";
import {
  LOCATION_CONFIRMATION_TTL_SECONDS,
  buildRevokeExistingWhere,
  createLocationNonce,
  hashNonce,
  locationConfirmationRequestSchema,
  normalizeFullAddress,
  signLocationConfirmationToken,
} from "@/lib/maps/location-confirmation";

export async function POST(request: Request) {
  try {
    const user = await requireRole(["CUSTOMER"]);
    if (!(await locationNonceReady())) {
      throw new AuthError(
        "Tính năng nhận/giao tận nhà chưa sẵn sàng. Vui lòng chọn mang đồ đến cửa hàng.",
        503
      );
    }
    if (!user.customerProfileId) {
      throw new AuthError("Không tìm thấy hồ sơ khách hàng", 403);
    }

    const body = await request.json();
    const parsed = locationConfirmationRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Thông tin vị trí không hợp lệ" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const fullAddress = normalizeFullAddress(input.fullAddress);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + LOCATION_CONFIRMATION_TTL_SECONDS * 1000);
    const nonce = createLocationNonce();
    const nonceHash = hashNonce(nonce);

    // Xác nhận lại cùng một địa điểm làm mất hiệu lực mọi bằng chứng cũ của phiên này.
    await prisma.locationConfirmationNonce.updateMany({
      where: buildRevokeExistingWhere(user.id, input.bookingSessionId, input.addressType),
      data: { consumedAt: now },
    });

    await prisma.locationConfirmationNonce.create({
      data: {
        nonceHash,
        userId: user.id,
        bookingSessionId: input.bookingSessionId,
        addressType: input.addressType,
        latitude: input.latitude,
        longitude: input.longitude,
        fullAddress,
        locationNotes: input.locationNotes?.trim() || null,
        source: input.source,
        gpsAccuracyMeters: input.gpsAccuracyMeters ?? null,
        expiresAt,
      },
    });

    const token = await signLocationConfirmationToken({
      userId: user.id,
      bookingSessionId: input.bookingSessionId,
      addressType: input.addressType,
      latitude: input.latitude,
      longitude: input.longitude,
      fullAddress,
      locationNotes: input.locationNotes?.trim() || undefined,
      source: input.source,
      gpsAccuracyMeters: input.gpsAccuracyMeters ?? undefined,
      nonce,
    });

    return NextResponse.json({
      token,
      expiresAt: expiresAt.toISOString(),
      addressType: input.addressType,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể xác nhận vị trí lúc này" }, { status: 500 });
  }
}

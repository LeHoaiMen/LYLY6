import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";

export const LOCATION_CONFIRMATION_TTL_SECONDS = 15 * 60;

const locationPayloadSchema = z.object({
  userId: z.string().min(1),
  bookingSessionId: z.string().trim().min(8).max(100),
  addressType: z.enum(["PICKUP", "DELIVERY"]),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  fullAddress: z.string().trim().min(5).max(500),
  locationNotes: z.string().trim().max(500).optional(),
  source: z.enum(["SEARCH", "PIN_DRAG", "GPS", "MANUAL"]),
  gpsAccuracyMeters: z.number().finite().nonnegative().max(100000).optional(),
  nonce: z.string().min(16).max(128),
});

export type LocationConfirmationPayload = z.infer<typeof locationPayloadSchema>;

/** Payload client gửi khi yêu cầu xác nhận: chỉ là dữ liệu vị trí thô, không có cờ xác nhận. */
export const locationConfirmationRequestSchema = locationPayloadSchema.omit({
  userId: true,
  nonce: true,
});
export type LocationConfirmationRequest = z.infer<typeof locationConfirmationRequestSchema>;

export interface LocationConfirmationTokenResult {
  payload: LocationConfirmationPayload;
  issuedAt: number;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET chưa được cấu hình hoặc quá ngắn");
  }
  return new TextEncoder().encode(secret);
}

export function createLocationNonce(): string {
  return randomBytes(32).toString("hex");
}

export function hashNonce(nonce: string): string {
  return createHash("sha256").update(nonce).digest("hex");
}

export function normalizeFullAddress(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export async function signLocationConfirmationToken(
  input: LocationConfirmationPayload,
  expiresInSeconds = LOCATION_CONFIRMATION_TTL_SECONDS
): Promise<string> {
  const payload = locationPayloadSchema.parse({
    ...input,
    fullAddress: normalizeFullAddress(input.fullAddress),
    locationNotes: input.locationNotes?.trim() || undefined,
  });
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${expiresInSeconds}s`)
    .sign(getSecretKey());
}

export async function verifyLocationConfirmationToken(
  token: string
): Promise<LocationConfirmationTokenResult | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const parsed = locationPayloadSchema.safeParse(payload);
    if (!parsed.success) return null;
    if (typeof payload.iat !== "number") return null;
    return { payload: parsed.data, issuedAt: payload.iat };
  } catch {
    return null;
  }
}

/** So khớp tọa độ/địa chỉ do client gửi với nội dung đã được server ký. */
export function assertConfirmationMatchesInput(
  payload: LocationConfirmationPayload,
  input: {
    addressType: "PICKUP" | "DELIVERY";
    latitude: number;
    longitude: number;
    fullAddress: string;
  }
): string | null {
  if (payload.addressType !== input.addressType) {
    return "Bằng chứng xác nhận không đúng loại địa chỉ.";
  }
  if (
    Math.abs(payload.latitude - input.latitude) > 0.0000001 ||
    Math.abs(payload.longitude - input.longitude) > 0.0000001
  ) {
    return "Vị trí đã thay đổi sau khi xác nhận. Vui lòng xác nhận lại.";
  }
  if (normalizeFullAddress(payload.fullAddress) !== normalizeFullAddress(input.fullAddress)) {
    return "Địa chỉ đã thay đổi sau khi xác nhận. Vui lòng xác nhận lại.";
  }
  return null;
}

export function validateConfirmationForOrder(
  token: string | undefined,
  result: LocationConfirmationTokenResult | null,
  expected: "PICKUP" | "DELIVERY",
  userId: string,
  bookingSessionId: string,
  location: { fullAddress: string; latitude: number | null; longitude: number | null }
): string | null {
  if (!token || !result) {
    return "Bằng chứng xác nhận vị trí không hợp lệ hoặc đã hết hạn.";
  }
  if (result.payload.userId !== userId) {
    return "Bằng chứng xác nhận không thuộc tài khoản này.";
  }
  if (result.payload.bookingSessionId !== bookingSessionId) {
    return "Bằng chứng xác nhận không đúng phiên đặt lịch.";
  }
  if (location.latitude === null || location.longitude === null) {
    return "Vui lòng chọn tọa độ trên bản đồ.";
  }
  return assertConfirmationMatchesInput(result.payload, {
    addressType: expected,
    latitude: location.latitude,
    longitude: location.longitude,
    fullAddress: location.fullAddress,
  });
}

export function buildNonceConsumeWhere(
  payload: LocationConfirmationPayload,
  now: Date
) {
  return {
    nonceHash: hashNonce(payload.nonce),
    userId: payload.userId,
    bookingSessionId: payload.bookingSessionId,
    addressType: payload.addressType,
    consumedAt: null,
    expiresAt: { gt: now },
  };
}

export function buildRevokeExistingWhere(
  userId: string,
  bookingSessionId: string,
  addressType: "PICKUP" | "DELIVERY"
) {
  return {
    userId,
    bookingSessionId,
    addressType,
    consumedAt: null,
  };
}

interface NonceStore {
  locationConfirmationNonce: {
    updateMany: (args: {
      where: ReturnType<typeof buildNonceConsumeWhere>;
      data: { consumedAt: Date };
    }) => Promise<{ count: number }>;
  };
}

/** Tiêu thụ nonce nguyên tử: chỉ một request thành công khi có nhiều request đồng thời. */
export async function consumeLocationNonce(
  tx: NonceStore,
  payload: LocationConfirmationPayload,
  now = new Date()
): Promise<boolean> {
  const result = await tx.locationConfirmationNonce.updateMany({
    where: buildNonceConsumeWhere(payload, now),
    data: { consumedAt: now },
  });
  return result.count === 1;
}

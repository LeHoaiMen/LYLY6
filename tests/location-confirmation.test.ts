import assert from "node:assert/strict";
import test from "node:test";

process.env.AUTH_SECRET = "test-secret-lyly6-location-confirmation-0123456789";

import {
  buildNonceConsumeWhere,
  consumeLocationNonce,
  createLocationNonce,
  hashNonce,
  locationConfirmationRequestSchema,
  signLocationConfirmationToken,
  validateConfirmationForOrder,
  verifyLocationConfirmationToken,
  type LocationConfirmationPayload,
} from "../src/lib/maps/location-confirmation";
import { onlineOrderSchema } from "../src/lib/validations/online-order";

function makePayload(
  overrides: Partial<LocationConfirmationPayload> = {}
): LocationConfirmationPayload {
  return {
    userId: "customer-user-1",
    bookingSessionId: "booking-session-001",
    addressType: "PICKUP",
    latitude: 10.008,
    longitude: 105.768,
    fullAddress: "KDC Hậu Thạnh Mỹ, Cái Răng, Cần Thơ",
    locationNotes: "Cổng xanh",
    source: "PIN_DRAG",
    gpsAccuracyMeters: 6.25,
    nonce: createLocationNonce(),
    ...overrides,
  };
}

function makeNonceStore(existingHashes: string[] = []) {
  const used = new Set<string>(existingHashes);
  return {
    used,
    locationConfirmationNonce: {
      updateMany: async ({ where }: { where: { nonceHash: string } }) => {
        if (used.has(where.nonceHash)) return { count: 0 };
        used.add(where.nonceHash);
        return { count: 1 };
      },
    },
  };
}

async function issueToken(payload: LocationConfirmationPayload) {
  return signLocationConfirmationToken(payload);
}

test("backend token binds userId, booking session, type, coordinates and address", async () => {
  const payload = makePayload();
  const token = await issueToken(payload);
  const verified = await verifyLocationConfirmationToken(token);

  assert.ok(verified);
  assert.equal(verified.payload.userId, payload.userId);
  assert.equal(verified.payload.bookingSessionId, payload.bookingSessionId);
  assert.equal(verified.payload.addressType, payload.addressType);
  assert.equal(verified.payload.latitude, payload.latitude);
  assert.equal(verified.payload.longitude, payload.longitude);
  assert.equal(verified.payload.fullAddress, payload.fullAddress);
  assert.equal(verified.payload.nonce, payload.nonce);
  assert.equal(hashNonce(verified.payload.nonce), hashNonce(payload.nonce));
});

test("tampered or expired token is rejected", async () => {
  const token = await issueToken(makePayload());
  const tampered = `${token.slice(0, -2)}XX`;
  assert.equal(await verifyLocationConfirmationToken(tampered), null);

  // Dùng -60s thay vì -1s để tránh flaky ở ranh giới giây của hệ thống.
  const expired = await signLocationConfirmationToken(makePayload(), -60);
  assert.equal(await verifyLocationConfirmationToken(expired), null);
});

test("frontend cannot send confirmation flags; request schema only accepts raw location", () => {
  const parsed = locationConfirmationRequestSchema.safeParse({
    bookingSessionId: "booking-session-001",
    addressType: "PICKUP",
    fullAddress: "KDC Hậu Thạnh Mỹ, Cái Răng, Cần Thơ",
    latitude: 10.008,
    longitude: 105.768,
    source: "PIN_DRAG",
    confirmed: true,
    confirmedAt: new Date().toISOString(),
    isTrusted: true,
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal("confirmed" in parsed.data, false);
    assert.equal("confirmedAt" in parsed.data, false);
  }
});

test("invalid coordinates, NaN, Infinity and empty address are rejected", () => {
  const base = {
    bookingSessionId: "booking-session-001",
    addressType: "PICKUP",
    source: "PIN_DRAG",
  };
  assert.equal(
    locationConfirmationRequestSchema.safeParse({ ...base, fullAddress: "Địa chỉ hợp lệ", latitude: 91, longitude: 105 }).success,
    false
  );
  assert.equal(
    locationConfirmationRequestSchema.safeParse({ ...base, fullAddress: "Địa chỉ hợp lệ", latitude: Number.NaN, longitude: 105 }).success,
    false
  );
  assert.equal(
    locationConfirmationRequestSchema.safeParse({ ...base, fullAddress: "Địa chỉ hợp lệ", latitude: Number.POSITIVE_INFINITY, longitude: 105 }).success,
    false
  );
  assert.equal(
    locationConfirmationRequestSchema.safeParse({ ...base, fullAddress: "  ", latitude: 10.008, longitude: 105.768 }).success,
    false
  );
});

test("another user, wrong session and wrong type cannot use a token", async () => {
  const payload = makePayload();
  const verified = await verifyLocationConfirmationToken(await issueToken(payload));
  assert.ok(verified);
  const location = {
    fullAddress: payload.fullAddress,
    latitude: payload.latitude,
    longitude: payload.longitude,
  };

  assert.match(
    validateConfirmationForOrder("token", verified, "PICKUP", "other-user", payload.bookingSessionId, location) ?? "",
    /không thuộc tài khoản/
  );
  assert.match(
    validateConfirmationForOrder("token", verified, "PICKUP", payload.userId, "other-booking-session", location) ?? "",
    /phiên đặt lịch/
  );
  assert.match(
    validateConfirmationForOrder("token", verified, "DELIVERY", payload.userId, payload.bookingSessionId, location) ?? "",
    /loại địa chỉ|khác/
  );
});

test("changing coordinates or address after confirmation invalidates the proof", async () => {
  const payload = makePayload();
  const verified = await verifyLocationConfirmationToken(await issueToken(payload));
  assert.ok(verified);

  const moved = validateConfirmationForOrder(
    "token",
    verified,
    "PICKUP",
    payload.userId,
    payload.bookingSessionId,
    { fullAddress: payload.fullAddress, latitude: 10.02, longitude: payload.longitude }
  );
  assert.match(moved ?? "", /Vị trí đã thay đổi/);

  const edited = validateConfirmationForOrder(
    "token",
    verified,
    "PICKUP",
    payload.userId,
    payload.bookingSessionId,
    { fullAddress: "Địa chỉ khác hoàn toàn", latitude: payload.latitude, longitude: payload.longitude }
  );
  assert.match(edited ?? "", /Địa chỉ đã thay đổi/);

  assert.equal(
    validateConfirmationForOrder(
      "token",
      verified,
      "PICKUP",
      payload.userId,
      payload.bookingSessionId,
      { fullAddress: payload.fullAddress, latitude: payload.latitude, longitude: payload.longitude }
    ),
    null
  );
});

test("nonce where clause is bound to user, session, type, unconsumed state and expiry", async () => {
  const payload = makePayload();
  const now = new Date();
  const where = buildNonceConsumeWhere(payload, now);
  assert.equal(where.nonceHash, hashNonce(payload.nonce));
  assert.equal(where.userId, payload.userId);
  assert.equal(where.bookingSessionId, payload.bookingSessionId);
  assert.equal(where.addressType, payload.addressType);
  assert.equal(where.consumedAt, null);
  assert.deepEqual(where.expiresAt, { gt: now });
});

test("nonce is consumed atomically once; replay and concurrent requests fail", async () => {
  const payload = makePayload();
  const store = makeNonceStore();
  assert.equal(await consumeLocationNonce(store, payload), true);
  assert.equal(await consumeLocationNonce(store, payload), false);

  const concurrentStore = makeNonceStore();
  const results = await Promise.all([
    consumeLocationNonce(concurrentStore, payload),
    consumeLocationNonce(concurrentStore, payload),
  ]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(results.filter((r) => !r).length, 1);
});

test("failed consumption leaves nonce unconsumed and does not mutate store", async () => {
  const payload = makePayload();
  const store = makeNonceStore([hashNonce(payload.nonce)]);
  assert.equal(await consumeLocationNonce(store, payload), false);
  assert.equal(store.used.size, 1);
});

test("online order validation needs one shared confirmation for door-to-door", () => {
  const base = {
    deliveryType: "PICKUP_DELIVERY" as const,
    pickupLocation: {
      fullAddress: "Địa chỉ lấy và giao đồ hợp lệ",
      latitude: 10.008,
      longitude: 105.768,
      source: "PIN_DRAG" as const,
    },
    serviceIds: ["service-a"],
  };

  assert.equal(onlineOrderSchema.safeParse(base).success, false);
  assert.equal(
    onlineOrderSchema.safeParse({
      ...base,
      bookingSessionId: "booking-session-001",
      locationConfirmationToken: "location-confirmation-token-001",
    }).success,
    true
  );
  // Client cũ gửi pickupConfirmationToken vẫn được chấp nhận.
  assert.equal(
    onlineOrderSchema.safeParse({
      ...base,
      bookingSessionId: "booking-session-001",
      pickupConfirmationToken: "pickup-confirmation-token-001",
    }).success,
    true
  );
  assert.equal(
    onlineOrderSchema.safeParse({
      ...base,
      deliveryType: "DROP_OFF",
      serviceIds: ["service-a"],
    }).success,
    true
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  assertOrderDetailRole,
  assertPaymentRoleAllowed,
  customerProfilesWhereForBranch,
  deliveryTasksWhereForActor,
  getBranchScope,
  orderWhereForBranch,
  ordersWhereForBranch,
} from "../src/lib/auth/access-policies";
import { AuthError } from "../src/lib/auth/errors";
import {
  createCustomerRegistration,
  CustomerRegistrationConflict,
  type CustomerRegistrationStore,
} from "../src/lib/auth/customer-registration";
import { resolveBootstrapAdminPassword } from "../prisma/bootstrap-admin-password";
import { normalizeCoordinates } from "../src/lib/maps/location";
import { buildOrderLocationSnapshots } from "../src/lib/maps/order-locations";
import { onlineOrderSchema } from "../src/lib/validations/online-order";
import { createWalkInOrderSchema } from "../src/lib/validations/business";
import { canUpdateOrderProcessing, processingStages, processingStatusFromLegacyOrder } from "../src/lib/orders/processing";

const registrationInput = {
  phone: "0912345678",
  fullName: "Khách hàng",
  passwordHash: "argon2id-hash",
  roleId: "customer-role",
};

function createRegistrationStore(options: {
  userId?: string | null;
  profileId?: string | null;
} = {}) {
  const writes: string[] = [];
  const store: CustomerRegistrationStore = {
    findUserIdByPhone: async () => options.userId ?? null,
    findProfileIdByPhone: async () => options.profileId ?? null,
    createUser: async (input) => {
      writes.push("user");
      return { id: "new-user", phone: input.phone, fullName: input.fullName };
    },
    createProfile: async () => {
      writes.push("profile");
    },
  };
  return { store, writes };
}

test("registration rejects an existing walk-in profile without linking or modifying it", async () => {
  const { store, writes } = createRegistrationStore({ profileId: "existing-profile" });

  await assert.rejects(
    createCustomerRegistration(store, registrationInput),
    (error: unknown) =>
      error instanceof CustomerRegistrationConflict &&
      error.reason === "profile_exists"
  );
  assert.deepEqual(writes, []);
});

test("registration rejects an existing account and creates a fresh profile for a new phone", async () => {
  const existingAccount = createRegistrationStore({ userId: "existing-user" });
  await assert.rejects(
    createCustomerRegistration(existingAccount.store, registrationInput),
    (error: unknown) =>
      error instanceof CustomerRegistrationConflict &&
      error.reason === "account_exists"
  );
  assert.deepEqual(existingAccount.writes, []);

  const freshRegistration = createRegistrationStore();
  const user = await createCustomerRegistration(
    freshRegistration.store,
    registrationInput
  );
  assert.equal(user.id, "new-user");
  assert.deepEqual(freshRegistration.writes, ["user", "profile"]);
});

test("order and customer queries are constrained to the assigned branch", () => {
  const branchId = getBranchScope({ role: "STAFF", branchId: "branch-a" });
  assert.deepEqual(orderWhereForBranch("order-a", branchId), {
    id: "order-a",
    branchId: "branch-a",
  });
  assert.deepEqual(customerProfilesWhereForBranch(branchId), {
    orders: { some: { branchId: "branch-a" } },
  });
  assert.deepEqual(ordersWhereForBranch(branchId), { branchId: "branch-a" });

  assert.equal(getBranchScope({ role: "ADMIN", branchId: null }), undefined);
  assert.deepEqual(orderWhereForBranch("order-global", undefined), {
    id: "order-global",
  });
  assert.throws(
    () => getBranchScope({ role: "MANAGER", branchId: null }),
    (error: unknown) => error instanceof AuthError && error.status === 403
  );
});

test("order detail is limited to admin, manager, and staff roles", () => {
  for (const role of ["ADMIN", "MANAGER", "STAFF"] as const) {
    assert.doesNotThrow(() => assertOrderDetailRole({ role }));
  }
  for (const role of ["SHIPPER", "CUSTOMER"] as const) {
    assert.throws(
      () => assertOrderDetailRole({ role }),
      (error: unknown) => error instanceof AuthError && error.status === 403
    );
  }
});

test("delivery location queries only include a shipper's assigned tasks", () => {
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "SHIPPER", id: "shipper-a", branchId: "branch-a" }),
    { shipperId: "shipper-a", order: { branchId: "branch-a" } }
  );
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "MANAGER", id: "manager-a", branchId: "branch-a" }),
    { order: { branchId: "branch-a" } }
  );
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "STAFF", id: "staff-a", branchId: "branch-a" }),
    { order: { branchId: "branch-a" } }
  );
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "ADMIN", id: "admin-a", branchId: null }),
    {}
  );
  assert.throws(
    () => deliveryTasksWhereForActor({ role: "CUSTOMER", id: "customer-a", branchId: null }),
    (error: unknown) => error instanceof AuthError && error.status === 403
  );
});

test("map coordinate normalization never invents a marker for absent or invalid coordinates", () => {
  assert.deepEqual(normalizeCoordinates("10.0080000", "105.7680000"), {
    latitude: 10.008,
    longitude: 105.768,
  });
  assert.deepEqual(normalizeCoordinates(0, 0), { latitude: 0, longitude: 0 });
  assert.equal(normalizeCoordinates(null, null), null);
  assert.equal(normalizeCoordinates("", "105.7"), null);
  assert.equal(normalizeCoordinates(91, 105.7), null);
  assert.equal(normalizeCoordinates(10, Number.NaN), null);
});

test("order map snapshots keep pickup and delivery separate and preserve legacy addresses without coordinates", () => {
  const current = buildOrderLocationSnapshots({
    addresses: [
      {
        id: "pickup",
        addressType: "PICKUP",
        fullAddress: "Địa chỉ lấy đồ",
        latitude: "10.0080000",
        longitude: "105.7680000",
        locationNotes: "Cổng xanh",
      },
      {
        id: "delivery",
        addressType: "DELIVERY",
        fullAddress: "Địa chỉ giao đồ",
        latitude: "10.0100000",
        longitude: "105.7700000",
        locationNotes: null,
      },
    ],
    pickupAddress: null,
    deliveryTasks: [],
  });
  assert.deepEqual(current.map(({ addressType }) => addressType), ["PICKUP", "DELIVERY"]);
  assert.deepEqual(normalizeCoordinates(current[0].latitude, current[0].longitude), {
    latitude: 10.008,
    longitude: 105.768,
  });
  assert.deepEqual(normalizeCoordinates(current[1].latitude, current[1].longitude), {
    latitude: 10.01,
    longitude: 105.77,
  });

  const legacy = buildOrderLocationSnapshots({
    addresses: [],
    pickupAddress: "Địa chỉ cũ chỉ có nội dung",
    notes: "Ghi chú khách | Địa chỉ giao riêng: Địa chỉ giao cũ (Cổng đỏ)",
    deliveryTasks: [],
  });
  assert.deepEqual(legacy.map(({ addressType }) => addressType), ["PICKUP", "DELIVERY"]);
  assert.equal(normalizeCoordinates(legacy[0].latitude, legacy[0].longitude), null);
  assert.equal(normalizeCoordinates(legacy[1].latitude, legacy[1].longitude), null);
});

test("online order validation preserves selected coordinates and rejects incomplete coordinate pairs", () => {
  const result = onlineOrderSchema.safeParse({
    deliveryType: "PICKUP_DELIVERY",
    pickupAddress: "Địa chỉ lấy đồ",
    pickupLocation: {
      fullAddress: "Địa chỉ lấy đồ",
      latitude: 10.008,
      longitude: 105.768,
      locationNotes: "Cổng xanh",
      source: "PIN_DRAG",
    },
    deliveryLocation: {
      fullAddress: "Địa chỉ giao đồ",
      latitude: 10.01,
      longitude: 105.77,
      locationNotes: "",
      source: "GPS",
      gpsAccuracyMeters: 6.25,
    },
    serviceIds: ["service-a"],
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.pickupLocation?.latitude, 10.008);
    assert.equal(result.data.pickupLocation?.longitude, 105.768);
    assert.equal(result.data.deliveryLocation?.latitude, 10.01);
  }

  assert.equal(
    onlineOrderSchema.safeParse({
      deliveryType: "PICKUP_DELIVERY",
      pickupLocation: {
        fullAddress: "Địa chỉ lấy đồ",
        latitude: 10.008,
        longitude: null,
      },
      serviceIds: ["service-a"],
    }).success,
    false
  );
});

test("payment API policy rejects Shipper and Customer roles even if permissions are stale", () => {
  assert.throws(
    () => assertPaymentRoleAllowed({ role: "SHIPPER" }),
    (error: unknown) => error instanceof AuthError && error.status === 403
  );
  assert.throws(
    () => assertPaymentRoleAllowed({ role: "CUSTOMER" }),
    (error: unknown) => error instanceof AuthError && error.status === 403
  );
  assert.doesNotThrow(() => assertPaymentRoleAllowed({ role: "STAFF" }));
});

test("bootstrap password default is limited to explicit local development", () => {
  assert.equal(
    resolveBootstrapAdminPassword({
      nodeEnv: "development",
      databaseUrl: "postgresql://localhost:5432/lyly6",
    }),
    "admin123"
  );
  assert.throws(
    () =>
      resolveBootstrapAdminPassword({
        nodeEnv: "production",
        databaseUrl: "postgresql://db.example/lyly6",
      }),
    /BOOTSTRAP_ADMIN_PASSWORD is required/
  );
  assert.throws(
    () =>
      resolveBootstrapAdminPassword({
        nodeEnv: "development",
        databaseUrl: "postgresql://db.example/lyly6",
      }),
    /BOOTSTRAP_ADMIN_PASSWORD is required/
  );
  assert.equal(
    resolveBootstrapAdminPassword({
      nodeEnv: "production",
      databaseUrl: "postgresql://db.example/lyly6",
      password: "configured-test-password",
    }),
    "configured-test-password"
  );
});

test("walk-in order accepts only a name and exactly three numeric phone suffix digits", () => {
  const valid = createWalkInOrderSchema.safeParse({ customerName: "Khach Tai Quay", customerPhoneSuffix: "382", items: [{ serviceId: "svc", actualWeight: 1 }] });
  assert.equal(valid.success, true);
  for (const suffix of ["38", "3832", "3a2", "0943099382"]) {
    const invalid = createWalkInOrderSchema.safeParse({ customerName: "Khach Tai Quay", customerPhoneSuffix: suffix, items: [{ serviceId: "svc", actualWeight: 1 }] });
    assert.equal(invalid.success, false);
  }
});

test("processing stages omit drying for wash-only orders and map legacy progress", () => {
  assert.deepEqual(processingStages(false), ["WAITING_FOR_WASH", "WASHING", "WASHED", "COMPLETED"]);
  assert.equal(processingStatusFromLegacyOrder("WASHING", true), "WASHING");
  assert.equal(processingStatusFromLegacyOrder("FOLDING", false), "WASHED");
  assert.equal(processingStatusFromLegacyOrder("FOLDING", true), "DRIED");
});

test("only Admin, Manager, and Staff can update laundry processing", () => {
  assert.equal(canUpdateOrderProcessing("ADMIN"), true);
  assert.equal(canUpdateOrderProcessing("MANAGER"), true);
  assert.equal(canUpdateOrderProcessing("STAFF"), true);
  assert.equal(canUpdateOrderProcessing("SHIPPER"), false);
  assert.equal(canUpdateOrderProcessing("CUSTOMER"), false);
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  activeOrderWhereForBranch,
  assertOrderDetailRole,
  assertPaymentRoleAllowed,
  customerProfilesWhereForBranch,
  customerWhereForBranch,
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
import {
  buildOrderLocationSnapshots,
  buildOrderMapMarkers,
} from "../src/lib/maps/order-locations";
import { onlineOrderSchema } from "../src/lib/validations/online-order";
import {
  createWalkInOrderSchema,
  editCustomerSchema,
  expenseSchema,
} from "../src/lib/validations/business";
import {
  expenseDateRange,
  expenseWhereForBranch,
} from "../src/lib/expenses/expense-query";
import {
  customerOmit,
  deletedAtFilter,
  orderOmit,
} from "../src/lib/db/soft-delete-compat";
import { formatDateTimeVN, formatOrderPlacedAt } from "../src/lib/format";
import {
  deliveryStatusLabel,
  orderStatusLabel,
  paymentStatusLabel,
} from "../src/lib/orders/status-labels";
import { calculateCompletionPricing } from "../src/lib/orders/processing-pricing";
import {
  ORDER_STATUS_BY_PROCESSING_DISPLAY,
  PROCESSING_STORED_BY_DISPLAY,
} from "../src/lib/orders/processing";
import { calculatePaymentState } from "../src/lib/payments/calculation";
import { apiErrorMessage } from "../src/lib/db/error-message";
import { editOrderSchema } from "../src/lib/validations/order-edit";
import { calculateBillableWeight, calculateItemSubtotal } from "../src/lib/pricing";
import {
  canApplyEditedTotal,
  editedDebtAmount,
  editedPaymentStatus,
} from "../src/lib/orders/order-edit";
import {
  PROCESSING_DISPLAY_LABELS,
  PROCESSING_DISPLAY_STAGES,
  canUpdateOrderProcessing,
  processingDisplayLabel,
  processingStages,
  processingStatusFromLegacyOrder,
  toProcessingDisplayStatus,
  toStoredProcessingStatus,
} from "../src/lib/orders/processing";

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
    orders: { some: { branchId: "branch-a", deletedAt: null } },
    deletedAt: null,
  });
  assert.deepEqual(ordersWhereForBranch(branchId), {
    branchId: "branch-a",
    deletedAt: null,
  });
  assert.deepEqual(
    activeOrderWhereForBranch("order-a", branchId),
    { id: "order-a", branchId: "branch-a", deletedAt: null }
  );
  assert.deepEqual(
    customerWhereForBranch("customer-a", branchId),
    {
      id: "customer-a",
      orders: { some: { branchId: "branch-a", deletedAt: null } },
      deletedAt: null,
    }
  );

  assert.equal(getBranchScope({ role: "ADMIN", branchId: null }), undefined);
  assert.deepEqual(orderWhereForBranch("order-global", undefined), {
    id: "order-global",
  });
  assert.throws(
    () => getBranchScope({ role: "MANAGER", branchId: null }),
    (error: unknown) => error instanceof AuthError && error.status === 403
  );
});

test("archived views opt in explicitly while active queries exclude soft-deleted rows", () => {
  assert.deepEqual(ordersWhereForBranch("branch-a", true), { branchId: "branch-a" });
  assert.deepEqual(ordersWhereForBranch(undefined), { deletedAt: null });
  assert.deepEqual(customerProfilesWhereForBranch("branch-a", true), {
    orders: { some: { branchId: "branch-a" } },
  });
  assert.deepEqual(customerWhereForBranch("customer-a", "branch-a", true), {
    id: "customer-a",
    orders: { some: { branchId: "branch-a" } },
  });
  assert.deepEqual(activeOrderWhereForBranch("order-a", undefined), {
    id: "order-a",
    deletedAt: null,
  });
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
    { shipperId: "shipper-a", order: { branchId: "branch-a", deletedAt: null } }
  );
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "MANAGER", id: "manager-a", branchId: "branch-a" }),
    { order: { branchId: "branch-a", deletedAt: null } }
  );
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "STAFF", id: "staff-a", branchId: "branch-a" }),
    { order: { branchId: "branch-a", deletedAt: null } }
  );
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "ADMIN", id: "admin-a", branchId: null }),
    { order: { deletedAt: null } }
  );
  assert.deepEqual(
    deliveryTasksWhereForActor({ role: "ADMIN", id: "admin-a", branchId: null }, true),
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
        confirmedAt: new Date("2026-12-06T08:00:00Z"),
      },
      {
        id: "delivery",
        addressType: "DELIVERY",
        fullAddress: "Địa chỉ giao đồ",
        latitude: "10.0100000",
        longitude: "105.7700000",
        locationNotes: null,
        confirmedAt: new Date("2026-12-06T08:05:00Z"),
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
    bookingSessionId: "booking-session-001",
    locationConfirmationToken: "location-confirmation-token-001",
    serviceIds: ["service-a"],
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.pickupLocation?.latitude, 10.008);
    assert.equal(result.data.pickupLocation?.longitude, 105.768);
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

test("order map markers dedupe identical coordinates and preserve distinct addresses", () => {
  const confirmedAt = new Date("2026-12-06T08:00:00Z");
  const pickup = {
    id: "pickup",
    addressType: "PICKUP" as const,
    fullAddress: "Địa chỉ lấy đồ",
    latitude: 10.008,
    longitude: 105.768,
    locationNotes: null,
    confirmedAt,
  };
  const delivery = {
    id: "delivery",
    addressType: "DELIVERY" as const,
    fullAddress: "Địa chỉ giao đồ",
    latitude: 10.01,
    longitude: 105.77,
    locationNotes: null,
    confirmedAt,
  };

  assert.equal(buildOrderMapMarkers([pickup, delivery]).length, 2);
  assert.deepEqual(
    buildOrderMapMarkers([pickup, { ...delivery, latitude: 10.008, longitude: 105.768 }]).map(
      (marker) => marker.label
    ),
    ["Lấy & giao đồ"]
  );
  assert.equal(buildOrderMapMarkers([pickup, { ...delivery, latitude: null, longitude: null }]).length, 1);
  assert.equal(
    buildOrderMapMarkers([
      { ...pickup, latitude: null, longitude: null },
      { ...delivery, latitude: null, longitude: null },
    ]).length,
    0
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

test("laundry progress maps legacy states to three display states without touching delivery or payment", () => {
  assert.deepEqual(PROCESSING_DISPLAY_STAGES, ["PENDING", "WASHING", "COMPLETED"]);
  assert.deepEqual(Object.values(PROCESSING_DISPLAY_LABELS), [
    "Chờ xác nhận",
    "Đang giặt",
    "Hoàn tất xử lý",
  ]);
  assert.equal(toProcessingDisplayStatus("WAITING_FOR_WASH"), "PENDING");
  assert.equal(toProcessingDisplayStatus("WASHING"), "WASHING");
  assert.equal(toProcessingDisplayStatus("WASHED"), "WASHING");
  assert.equal(toProcessingDisplayStatus("DRYING"), "WASHING");
  assert.equal(toProcessingDisplayStatus("DRIED"), "WASHING");
  assert.equal(toProcessingDisplayStatus("COMPLETED"), "COMPLETED");
  assert.equal(toProcessingDisplayStatus(null), "PENDING");
  // Các enum giao nhận/thanh toán không bị hiểu là tiến độ giặt sấy.
  assert.equal(toProcessingDisplayStatus("DELIVERING"), "PENDING");
  assert.equal(toProcessingDisplayStatus("PAID"), "PENDING");

  assert.equal(toStoredProcessingStatus("PENDING"), "WAITING_FOR_WASH");
  assert.equal(toStoredProcessingStatus("WASHING"), "WASHING");
  assert.equal(toStoredProcessingStatus("COMPLETED"), "COMPLETED");
  assert.equal(processingDisplayLabel("DRIED"), "Đang giặt");
  assert.equal(processingDisplayLabel("READY"), "Chờ xác nhận");
  assert.equal(processingDisplayLabel("COMPLETED"), "Hoàn tất xử lý");
});

test("every declared enum status has a Vietnamese label and unknown codes stay safe", () => {
  assert.equal(orderStatusLabel("PENDING_CONFIRMATION"), "Chờ xác nhận");
  assert.equal(orderStatusLabel("CONFIRMED"), "Đã xác nhận");
  assert.equal(orderStatusLabel("RECEIVED"), "Đã nhận đồ");
  assert.equal(orderStatusLabel("WASHING"), "Đang giặt");
  assert.equal(orderStatusLabel("DRYING"), "Đang sấy");
  assert.equal(orderStatusLabel("FOLDING"), "Đang gấp");
  assert.equal(orderStatusLabel("READY"), "Sẵn sàng");
  assert.equal(orderStatusLabel("DELIVERING"), "Đang giao");
  assert.equal(orderStatusLabel("COMPLETED"), "Hoàn tất");
  assert.equal(orderStatusLabel("CANCELLED"), "Đã hủy");
  assert.equal(orderStatusLabel("UNKNOWN_CODE"), "Trạng thái đang cập nhật");
  assert.equal(orderStatusLabel(null), "Trạng thái đang cập nhật");

  assert.equal(paymentStatusLabel("UNPAID"), "Chưa thanh toán");
  assert.equal(paymentStatusLabel("PARTIALLY_REFUNDED"), "Hoàn tiền một phần");
  assert.equal(paymentStatusLabel(undefined), "Trạng thái đang cập nhật");

  assert.equal(deliveryStatusLabel("IN_PROGRESS"), "Đang thực hiện");
  assert.equal(deliveryStatusLabel("FAILED"), "Thất bại");
  assert.equal(deliveryStatusLabel("UNKNOWN"), "Trạng thái đang cập nhật");
});

test("processing filters keep legacy and intermediate states in the right bucket", () => {
  assert.deepEqual(PROCESSING_STORED_BY_DISPLAY.PENDING, ["WAITING_FOR_WASH"]);
  assert.deepEqual(PROCESSING_STORED_BY_DISPLAY.WASHING, ["WASHING", "WASHED", "DRYING", "DRIED"]);
  assert.deepEqual(PROCESSING_STORED_BY_DISPLAY.COMPLETED, ["COMPLETED"]);
  assert.deepEqual(ORDER_STATUS_BY_PROCESSING_DISPLAY.COMPLETED, ["READY", "COMPLETED"]);
});

test("completion pricing uses unit-price snapshots for one and many services", () => {
  const base = {
    bundle: { id: "a", serviceName: "Giặt khô", unit: "kg", unitPrice: 7000, minWeight: 1, roundingRule: "CEIL_0_5", surcharge: 0 },
    shirt: { id: "b", serviceName: "Tẩy áo", unit: "cái", unitPrice: 20000, minWeight: null, roundingRule: "NONE", surcharge: 2000 },
  };
  const one = calculateCompletionPricing([base.bundle], { a: 1.2 }, 0, 0, 0);
  assert.equal(one.priced[0].billableWeight, 1.5);
  assert.equal(one.total, 10500);

  const many = calculateCompletionPricing([base.bundle, base.shirt], { a: 1.2, b: 2 }, 5000, 2000, 3000);
  assert.equal(many.subtotal, 10500 + 42000);
  assert.equal(many.total, 55500);
  assert.equal(many.debt, 52500);
});

test("order placed time is rendered in Vietnam timezone, including midnight boundary", () => {
  assert.equal(formatOrderPlacedAt("2026-12-05T17:00:00.000Z"), "06/12/2026 – 00:00");
  assert.equal(formatOrderPlacedAt("2026-12-06T16:59:59.000Z"), "06/12/2026 – 23:59");
  assert.equal(formatOrderPlacedAt("2026-12-05T17:00:00.000Z", true), "06/12/2026 – 00:00:00");
  assert.equal(formatDateTimeVN("2026-12-06T14:39:06.027Z"), "06/12/2026 – 21:39:06");
});

test("payment calculation handles full, partial and over payment without touching history", () => {
  const full = calculatePaymentState(7000, [{ type: "PAYMENT", amount: 7000 }]);
  assert.deepEqual(
    { paid: full.netPaidAmount, debt: full.debtAmount, status: full.paymentStatus },
    { paid: 7000, debt: 0, status: "PAID" }
  );

  const partial = calculatePaymentState(7000, [{ type: "PAYMENT", amount: 3000 }]);
  assert.deepEqual(
    { paid: partial.netPaidAmount, debt: partial.debtAmount, status: partial.paymentStatus },
    { paid: 3000, debt: 4000, status: "PARTIAL" }
  );

  const over = calculatePaymentState(7000, [{ type: "PAYMENT", amount: 8000 }]);
  assert.equal(over.debtAmount, 0);
  assert.equal(over.paymentStatus, "PAID");

  const refunded = calculatePaymentState(7000, [
    { type: "PAYMENT", amount: 7000 },
    { type: "REFUND", amount: 2000 },
  ]);
  assert.deepEqual(
    { paid: refunded.netPaidAmount, debt: refunded.debtAmount, status: refunded.paymentStatus },
    { paid: 5000, debt: 2000, status: "PARTIALLY_REFUNDED" }
  );
});

test("API error messages expose actionable causes instead of a generic string", () => {
  const missingColumn = Object.assign(new Error("The column Order.deletedAt does not exist"), { code: "P2022" });
  assert.match(apiErrorMessage(missingColumn, "Không thể ghi nhận giao dịch"), /migration/);
  assert.match(apiErrorMessage(new Error("boom"), "Không thể ghi nhận giao dịch"), /boom/);
  assert.equal(apiErrorMessage("x", "Fallback"), "Fallback");
});

test("schema compatibility helpers never reference columns before migration", () => {
  assert.deepEqual(deletedAtFilter(false), {});
  assert.deepEqual(deletedAtFilter(false, true), {});
  assert.deepEqual(deletedAtFilter(true), { deletedAt: null });
  assert.deepEqual(deletedAtFilter(true, true), { deletedAt: { not: null } });
  assert.deepEqual(orderOmit(false), { deletedAt: true });
  assert.deepEqual(customerOmit(false), { deletedAt: true });
  assert.equal(orderOmit(true), undefined);
  assert.equal(customerOmit(true), undefined);
});

test("customer edit validates identity fields without accepting account data", () => {
  const parsed = editCustomerSchema.parse({
    fullName: "  Nguyễn Văn A  ",
    phone: "0912345678",
    address: " Cần Thơ ",
    notes: "Khách quen",
    role: "ADMIN",
    userId: "victim",
    isActive: true,
  });
  assert.deepEqual(Object.keys(parsed).sort(), ["address", "fullName", "notes", "phone"]);
  assert.equal(parsed.fullName, "Nguyễn Văn A");
  assert.equal(editCustomerSchema.safeParse({}).success, false);
  assert.equal(editCustomerSchema.safeParse({ fullName: "A" }).success, false);
  assert.equal(editCustomerSchema.safeParse({ phone: "1" }).success, false);
  assert.equal(editCustomerSchema.safeParse({ notes: "x".repeat(501) }).success, false);
});

test("expense amount rejects invalid values and keeps note optional", () => {
  assert.equal(expenseSchema.safeParse({ amount: 150000 }).success, true);
  assert.equal(expenseSchema.safeParse({ amount: "150000", note: "Tiền điện" }).success, true);
  assert.deepEqual(expenseSchema.parse({ amount: "150000", note: "  Tiền điện  " }), {
    amount: 150000,
    note: "Tiền điện",
  });
  for (const amount of [0, -1, -150000, 1.5, "1.5", "", "abc", true, null, undefined, NaN, 2147483648]) {
    assert.equal(
      expenseSchema.safeParse({ amount }).success,
      false,
      `amount ${String(amount)} must be rejected`
    );
  }
  assert.equal(expenseSchema.safeParse({ amount: 1, note: "x".repeat(501) }).success, false);
});

test("expense date range uses Vietnam timezone and branch scope follows the actor", () => {
  const range = expenseDateRange("2026-12-06", "2026-12-06");
  assert.equal(range.gte?.toISOString(), "2026-12-05T17:00:00.000Z");
  assert.equal(range.lte?.toISOString(), "2026-12-06T16:59:59.999Z");
  assert.deepEqual(expenseDateRange("", ""), {});
  assert.deepEqual(expenseDateRange("not-a-date", null), {});

  assert.deepEqual(expenseWhereForBranch(undefined, {}), {});
  assert.deepEqual(expenseWhereForBranch("branch-1", {}), { branchId: "branch-1" });
  assert.deepEqual(expenseWhereForBranch("branch-1", range), {
    branchId: "branch-1",
    incurredAt: range,
  });
});

test("order edit input never accepts financial fields or invalid weights", () => {
  const parsed = editOrderSchema.parse({
    notes: "Ghi chú mới",
    customerAddress: "Địa chỉ mới",
    items: [{ id: "item-1", actualWeight: 2.5 }],
    totalAmount: 1,
    paidAmount: 999999,
    paymentStatus: "PAID",
    status: "COMPLETED",
  });
  assert.deepEqual(Object.keys(parsed).sort(), ["customerAddress", "items", "notes"]);
  assert.equal(editOrderSchema.safeParse({}).success, false);
  assert.equal(
    editOrderSchema.safeParse({ items: [{ id: "item-1", actualWeight: -1 }] }).success,
    false
  );
  assert.equal(
    editOrderSchema.safeParse({ items: [{ id: "item-1", actualWeight: 0 }] }).success,
    false
  );
  assert.equal(
    editOrderSchema.safeParse({ notes: "x".repeat(1001) }).success,
    false
  );
});

test("order edit reprices from the stored snapshot, not the current price list", () => {
  const stored = {
    unitPrice: 50000,
    minWeight: 1,
    roundingRule: "CEIL_0_5",
    surcharge: 2000,
  };
  const billable = calculateBillableWeight(1.2, stored.minWeight, stored.roundingRule);
  assert.equal(billable, 1.5);
  assert.equal(calculateItemSubtotal(billable, stored.unitPrice, stored.surcharge), 77000);
  assert.equal(calculateBillableWeight(0.4, null, "NONE"), 0.4);
  assert.equal(calculateBillableWeight(1.1, null, "CEIL_1"), 2);
});

test("paid orders cannot be edited into a total below the collected amount", () => {
  assert.equal(canApplyEditedTotal(200000, 100000), true);
  assert.equal(canApplyEditedTotal(100000, 100000), true);
  assert.equal(canApplyEditedTotal(99999, 100000), false);
  assert.equal(canApplyEditedTotal(-1, 0), false);
  assert.equal(canApplyEditedTotal(NaN, 0), false);
  assert.equal(editedDebtAmount(200000, 100000), 100000);
  assert.equal(editedDebtAmount(100000, 100000), 0);
  assert.equal(editedPaymentStatus(200000, 100000, false), "PARTIAL");
  assert.equal(editedPaymentStatus(100000, 100000, false), "PAID");
  assert.equal(editedPaymentStatus(100000, 100000, true), null);
});

test("only Admin, Manager, and Staff can update laundry processing", () => {
  assert.equal(canUpdateOrderProcessing("ADMIN"), true);
  assert.equal(canUpdateOrderProcessing("MANAGER"), true);
  assert.equal(canUpdateOrderProcessing("STAFF"), true);
  assert.equal(canUpdateOrderProcessing("SHIPPER"), false);
  assert.equal(canUpdateOrderProcessing("CUSTOMER"), false);
});

import assert from "node:assert/strict";
import test from "node:test";
import argon2 from "argon2";
import {
  authenticateCustomerWithStore,
  authenticateStaffWithStore,
  authenticateUnifiedWithStore,
  type CredentialStore,
  type CredentialUser,
  type PasswordVerifier,
} from "../src/lib/auth/credential-policy";
import {
  canRoleAccessPath,
  getRoleHomePath,
  requiresAuthentication,
  resolvePostLoginRedirect,
  sanitizeNextPath,
} from "../src/lib/auth/login-redirect";
import { unifiedLoginSchema } from "../src/lib/validations/auth";

function makeUser(
  overrides: Partial<CredentialUser> & { id: string; roleCode: string }
): CredentialUser {
  return {
    id: overrides.id,
    phone: overrides.phone ?? null,
    username: overrides.username ?? null,
    fullName: overrides.fullName ?? "Người dùng thử",
    passwordHash: overrides.passwordHash ?? "hash:secret",
    branchId: overrides.branchId ?? null,
    isActive: overrides.isActive ?? true,
    mustChangePassword: overrides.mustChangePassword ?? false,
    role: { code: overrides.roleCode },
  };
}

function makeStore(users: CredentialUser[]): CredentialStore {
  return {
    findByPhone: async (phone) =>
      users.find((user) => user.phone === phone) ?? null,
    findByUsername: async (username) =>
      users.find((user) => user.username === username) ?? null,
  };
}

const verifyPassword: PasswordVerifier = async (passwordHash, password) =>
  passwordHash === `hash:${password}`;

const customer = makeUser({
  id: "customer-1",
  phone: "0912345678",
  username: null,
  roleCode: "CUSTOMER",
  passwordHash: "hash:customer-pass",
});

const admin = makeUser({
  id: "admin-1",
  username: "admin",
  roleCode: "ADMIN",
  passwordHash: "hash:admin-pass",
});

test("CUSTOMER logs in with the correct phone and password", async () => {
  const result = await authenticateUnifiedWithStore(
    makeStore([customer]),
    verifyPassword,
    "0912345678",
    "customer-pass"
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.user.id, "customer-1");
    assert.equal(result.role, "CUSTOMER");
  }
});

test("CUSTOMER with a wrong password is rejected", async () => {
  const result = await authenticateUnifiedWithStore(
    makeStore([customer]),
    verifyPassword,
    "0912345678",
    "wrong-password"
  );

  assert.equal(result.ok, false);
});

test("ADMIN logs in with the correct username and password", async () => {
  const result = await authenticateUnifiedWithStore(
    makeStore([admin]),
    verifyPassword,
    "admin",
    "admin-pass"
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.user.id, "admin-1");
    assert.equal(result.role, "ADMIN");
  }
});

test("ADMIN with a wrong password is rejected", async () => {
  const result = await authenticateUnifiedWithStore(
    makeStore([admin]),
    verifyPassword,
    "admin",
    "wrong-password"
  );

  assert.equal(result.ok, false);
});

test("a customer username cannot be used in place of the customer phone", async () => {
  const customerWithUsername = makeUser({
    id: "customer-2",
    phone: "0987654321",
    username: "khachhang",
    roleCode: "CUSTOMER",
    passwordHash: "hash:customer-pass",
  });

  const result = await authenticateUnifiedWithStore(
    makeStore([customerWithUsername]),
    verifyPassword,
    "khachhang",
    "customer-pass"
  );

  assert.equal(result.ok, false);
});

test("an admin phone cannot be used in place of the admin username", async () => {
  const adminWithPhone = makeUser({
    id: "admin-2",
    phone: "0901234567",
    username: "quanly",
    roleCode: "ADMIN",
    passwordHash: "hash:admin-pass",
  });

  const result = await authenticateUnifiedWithStore(
    makeStore([adminWithPhone]),
    verifyPassword,
    "0901234567",
    "admin-pass"
  );

  assert.equal(result.ok, false);
});

test("duplicate identifiers never auto-select the higher-privilege account", async () => {
  const customerWithPhone = makeUser({
    id: "customer-3",
    phone: "0900111222",
    roleCode: "CUSTOMER",
    passwordHash: "hash:shared-pass",
  });
  const adminWithUsername = makeUser({
    id: "admin-3",
    username: "0900111222",
    roleCode: "ADMIN",
    passwordHash: "hash:shared-pass",
  });

  const result = await authenticateUnifiedWithStore(
    makeStore([customerWithPhone, adminWithUsername]),
    verifyPassword,
    "0900111222",
    "shared-pass"
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.reason, "ambiguous");
  }
});

test("duplicate identifiers can be resolved safely by exactly one matching password", async () => {
  const customerWithPhone = makeUser({
    id: "customer-4",
    phone: "0900333444",
    roleCode: "CUSTOMER",
    passwordHash: "hash:customer-only",
  });
  const adminWithUsername = makeUser({
    id: "admin-4",
    username: "0900333444",
    roleCode: "ADMIN",
    passwordHash: "hash:admin-only",
  });
  const store = makeStore([customerWithPhone, adminWithUsername]);

  const adminResult = await authenticateUnifiedWithStore(
    store,
    verifyPassword,
    "0900333444",
    "admin-only"
  );
  assert.equal(adminResult.ok, true);
  if (adminResult.ok) {
    assert.equal(adminResult.role, "ADMIN");
  }

  const customerResult = await authenticateUnifiedWithStore(
    store,
    verifyPassword,
    "0900333444",
    "customer-only"
  );
  assert.equal(customerResult.ok, true);
  if (customerResult.ok) {
    assert.equal(customerResult.role, "CUSTOMER");
  }
});

test("inactive accounts cannot create a session even with the correct password", async () => {
  const inactiveCustomer = makeUser({
    id: "customer-inactive",
    phone: "0905556666",
    roleCode: "CUSTOMER",
    passwordHash: "hash:customer-pass",
    isActive: false,
  });

  const result = await authenticateUnifiedWithStore(
    makeStore([inactiveCustomer]),
    verifyPassword,
    "0905556666",
    "customer-pass"
  );

  assert.equal(result.ok, false);
});

test("unified login keeps verifying the existing Argon2id password hashes", async () => {
  const passwordHash = await argon2.hash("MatKhauThuNghiem123", {
    type: argon2.argon2id,
  });
  const customerWithRealHash = makeUser({
    id: "customer-argon2",
    phone: "0907778888",
    roleCode: "CUSTOMER",
    passwordHash,
  });

  const result = await authenticateUnifiedWithStore(
    makeStore([customerWithRealHash]),
    (hash, password) => argon2.verify(hash, password),
    "0907778888",
    "MatKhauThuNghiem123"
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.role, "CUSTOMER");
  }
});

test("legacy customer and admin mechanisms keep rejecting the other account type", async () => {
  const customerResult = await authenticateCustomerWithStore(
    makeStore([customer, admin]),
    verifyPassword,
    "admin",
    "admin-pass"
  );
  assert.equal(customerResult.ok, false);

  const staffResult = await authenticateStaffWithStore(
    makeStore([customer, admin]),
    verifyPassword,
    "admin",
    "admin-pass"
  );
  assert.equal(staffResult.ok, true);
});

test("each staff role keeps its existing landing page", () => {
  assert.equal(getRoleHomePath("ADMIN"), "/admin");
  assert.equal(getRoleHomePath("MANAGER"), "/admin");
  assert.equal(getRoleHomePath("STAFF"), "/admin/orders");
  assert.equal(getRoleHomePath("SHIPPER"), "/admin/deliveries");
  assert.equal(getRoleHomePath("CUSTOMER"), "/");

  assert.equal(
    resolvePostLoginRedirect({ role: "MANAGER" }),
    "/admin"
  );
  assert.equal(
    resolvePostLoginRedirect({ role: "STAFF" }),
    "/admin/orders"
  );
  assert.equal(
    resolvePostLoginRedirect({ role: "SHIPPER" }),
    "/admin/deliveries"
  );
});

test("mustChangePassword always takes precedence for staff accounts", () => {
  for (const role of ["ADMIN", "MANAGER", "STAFF", "SHIPPER"]) {
    assert.equal(
      resolvePostLoginRedirect({
        role,
        mustChangePassword: true,
        next: "/admin/orders",
      }),
      "/admin/change-password"
    );
  }
});

test("an oversized next parameter is ignored instead of blocking login", () => {
  const parsed = unifiedLoginSchema.safeParse({
    identifier: "0912345678",
    password: "secret1",
    next: `/${"x".repeat(600)}`,
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.next, null);
  }
});

test("next paths are same-origin and role scoped", () => {
  assert.equal(sanitizeNextPath("/don-hang", "CUSTOMER"), "/don-hang");
  assert.equal(sanitizeNextPath("/don-hang?tab=1", "CUSTOMER"), "/don-hang?tab=1");
  assert.equal(sanitizeNextPath("/admin", "ADMIN"), "/admin");
  assert.equal(sanitizeNextPath("/admin/orders?status=NEW", "STAFF"), "/admin/orders?status=NEW");

  assert.equal(sanitizeNextPath("/admin", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/admin/orders", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/don-hang", "ADMIN"), null);
  assert.equal(sanitizeNextPath("/don-hang", "STAFF"), null);

  assert.equal(sanitizeNextPath("https://evil.example", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("//evil.example", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/\\evil.example", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/%5Cevil.example", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/api/auth/logout", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/admin%2F..%2Fdon-hang", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/don-hang%2F..%2Fadmin", "CUSTOMER"), null);

  assert.equal(sanitizeNextPath("/dang-nhap", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/dang-ky", "CUSTOMER"), null);
  assert.equal(sanitizeNextPath("/admin/login", "ADMIN"), null);
  assert.equal(sanitizeNextPath("/admin/change-password", "ADMIN"), null);
});

test("role redirects reject any cross-role next parameter", () => {
  assert.equal(
    resolvePostLoginRedirect({ role: "CUSTOMER", next: "/admin" }),
    "/"
  );
  assert.equal(
    resolvePostLoginRedirect({ role: "ADMIN", next: "/don-hang" }),
    "/admin"
  );
  assert.equal(
    resolvePostLoginRedirect({ role: "STAFF", next: "/don-hang" }),
    "/admin/orders"
  );
  assert.equal(
    resolvePostLoginRedirect({ role: "STAFF", next: "/admin/orders" }),
    "/admin/orders"
  );
});

test("CUSTOMER cannot access the admin area while staff can", () => {
  assert.equal(canRoleAccessPath("CUSTOMER", "/admin"), false);
  assert.equal(canRoleAccessPath("CUSTOMER", "/admin/orders"), false);
  assert.equal(canRoleAccessPath("CUSTOMER", "/don-hang"), true);
  assert.equal(canRoleAccessPath("CUSTOMER", "/tai-khoan"), true);
  assert.equal(canRoleAccessPath("CUSTOMER", "/tai-khoan/orders"), true);
  assert.equal(canRoleAccessPath("ADMIN", "/admin"), true);
  assert.equal(canRoleAccessPath("STAFF", "/admin/orders"), true);
  assert.equal(canRoleAccessPath("SHIPPER", "/admin/deliveries"), true);
  assert.equal(canRoleAccessPath("ADMIN", "/don-hang"), false);
  assert.equal(canRoleAccessPath("MANAGER", "/tai-khoan"), false);
  assert.equal(canRoleAccessPath("STAFF", "/tai-khoan"), false);
  assert.equal(canRoleAccessPath("SHIPPER", "/tai-khoan"), false);
  assert.equal(canRoleAccessPath("ADMIN", "/tai-khoan"), false);

  assert.equal(requiresAuthentication("/admin"), true);
  assert.equal(requiresAuthentication("/admin/orders"), true);
  assert.equal(requiresAuthentication("/don-hang"), true);
  assert.equal(requiresAuthentication("/dat-lich"), true);
  assert.equal(requiresAuthentication("/tai-khoan"), true);
  assert.equal(requiresAuthentication("/tai-khoan/orders"), true);
  assert.equal(requiresAuthentication("/"), false);
});

test("role scoped next parameter keeps account page on the customer side", () => {
  assert.equal(sanitizeNextPath("/tai-khoan", "CUSTOMER"), "/tai-khoan");
  assert.equal(sanitizeNextPath("/tai-khoan", "ADMIN"), null);
  assert.equal(sanitizeNextPath("/tai-khoan", "STAFF"), null);
  assert.equal(
    resolvePostLoginRedirect({ role: "CUSTOMER", next: "/tai-khoan" }),
    "/tai-khoan"
  );
  assert.equal(
    resolvePostLoginRedirect({ role: "STAFF", next: "/tai-khoan" }),
    "/admin/orders"
  );
});

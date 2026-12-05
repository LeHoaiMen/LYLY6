import { isRoleCode, isStaffRole, type RoleCode } from "./login-redirect";

export interface CredentialUser {
  id: string;
  phone: string | null;
  username: string | null;
  fullName: string;
  passwordHash: string;
  branchId: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  role: { code: string };
}

export interface CredentialStore {
  findByPhone(phone: string): Promise<CredentialUser | null>;
  findByUsername(username: string): Promise<CredentialUser | null>;
}

export type PasswordVerifier = (
  passwordHash: string,
  password: string
) => Promise<boolean>;

export type CredentialResult =
  | { ok: true; user: CredentialUser; role: RoleCode }
  | { ok: false; reason: "invalid" | "ambiguous" };

const INVALID: CredentialResult = { ok: false, reason: "invalid" };

function toSuccess(user: CredentialUser): CredentialResult {
  return {
    ok: true,
    user,
    role: user.role.code as RoleCode,
  };
}

/**
 * Customer authentication keeps using the exact same rule as the customer
 * login API: look up by phone, verify with the existing password hash, then
 * require an active CUSTOMER account.
 */
export async function authenticateCustomerWithStore(
  store: CredentialStore,
  verifyPassword: PasswordVerifier,
  phone: string,
  password: string
): Promise<CredentialResult> {
  const user = await store.findByPhone(phone);
  if (!user) {
    return INVALID;
  }

  const passwordIsValid = await verifyPassword(user.passwordHash, password);
  if (!passwordIsValid || !user.isActive) {
    return INVALID;
  }

  if (user.role.code !== "CUSTOMER") {
    return INVALID;
  }

  return toSuccess(user);
}

/**
 * Staff authentication keeps using the exact same rule as the admin login
 * API: look up by username, verify with the existing password hash, then
 * require an active ADMIN/MANAGER/STAFF/SHIPPER account.
 */
export async function authenticateStaffWithStore(
  store: CredentialStore,
  verifyPassword: PasswordVerifier,
  username: string,
  password: string
): Promise<CredentialResult> {
  const user = await store.findByUsername(username);
  if (!user) {
    return INVALID;
  }

  const passwordIsValid = await verifyPassword(user.passwordHash, password);
  if (!passwordIsValid || !user.isActive) {
    return INVALID;
  }

  if (!isStaffRole(user.role.code)) {
    return INVALID;
  }

  return toSuccess(user);
}

/**
 * Unified login first resolves the identifier through both existing
 * mechanisms. A phone can only authenticate a CUSTOMER, and a username can
 * only authenticate a staff account. If the same text identifies two
 * different accounts, the password decides which identity is proven; if both
 * passwords match, no session is created.
 */
export async function authenticateUnifiedWithStore(
  store: CredentialStore,
  verifyPassword: PasswordVerifier,
  identifier: string,
  password: string
): Promise<CredentialResult> {
  const [byPhone, byUsername] = await Promise.all([
    store.findByPhone(identifier),
    store.findByUsername(identifier),
  ]);

  const candidates: CredentialUser[] = [];
  if (byPhone && byPhone.role.code === "CUSTOMER") {
    candidates.push(byPhone);
  }
  if (byUsername && isStaffRole(byUsername.role.code)) {
    candidates.push(byUsername);
  }

  const distinctCandidates = Array.from(
    new Map(candidates.map((candidate) => [candidate.id, candidate])).values()
  );

  if (distinctCandidates.length === 0) {
    return INVALID;
  }

  const matches: CredentialUser[] = [];
  for (const candidate of distinctCandidates) {
    if (await verifyPassword(candidate.passwordHash, password)) {
      matches.push(candidate);
    }
  }

  if (matches.length === 0) {
    return INVALID;
  }

  if (matches.length > 1) {
    return { ok: false, reason: "ambiguous" };
  }

  const user = matches[0];
  if (!user.isActive || !isRoleCode(user.role.code)) {
    return INVALID;
  }

  return toSuccess(user);
}

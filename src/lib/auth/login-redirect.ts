export const STAFF_ROLE_CODES = ["ADMIN", "MANAGER", "STAFF", "SHIPPER"] as const;

export type StaffRoleCode = (typeof STAFF_ROLE_CODES)[number];
export type RoleCode = StaffRoleCode | "CUSTOMER";

const STAFF_ROLES = new Set<string>(STAFF_ROLE_CODES);
const INTERNAL_ORIGIN = "https://lyly6.invalid";

export function isStaffRole(role: string): role is StaffRoleCode {
  return STAFF_ROLES.has(role);
}

export function isRoleCode(role: string): role is RoleCode {
  return role === "CUSTOMER" || isStaffRole(role);
}

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function isCustomerOnlyPath(pathname: string): boolean {
  return (
    pathname === "/dat-lich" ||
    pathname.startsWith("/dat-lich/") ||
    pathname === "/don-hang" ||
    pathname.startsWith("/don-hang/") ||
    pathname === "/tai-khoan" ||
    pathname.startsWith("/tai-khoan/")
  );
}

export function requiresAuthentication(pathname: string): boolean {
  return isAdminPath(pathname) || isCustomerOnlyPath(pathname);
}

export function canRoleAccessPath(role: string, pathname: string): boolean {
  if (isAdminPath(pathname)) {
    return isStaffRole(role);
  }
  if (isCustomerOnlyPath(pathname)) {
    return role === "CUSTOMER";
  }
  return true;
}

export function getRoleHomePath(role: string): string {
  switch (role) {
    case "CUSTOMER":
      return "/";
    case "ADMIN":
    case "MANAGER":
      return "/admin";
    case "STAFF":
      return "/admin/orders";
    case "SHIPPER":
      return "/admin/deliveries";
    default:
      return "/";
  }
}

/**
 * Only accepts same-origin, internal paths. Administrative sessions may only
 * continue to an admin path, and customers can never continue to /admin.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  role: string
): string | null {
  if (!next || next.length > 512) {
    return null;
  }
  if (!next.startsWith("/") || next.startsWith("//")) {
    return null;
  }
  if (next.includes("\\") || /[\u0000-\u001f\u007f]/.test(next)) {
    return null;
  }
  if (/%2f|%5c/i.test(next)) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(next, INTERNAL_ORIGIN);
  } catch {
    return null;
  }

  if (url.origin !== INTERNAL_ORIGIN) {
    return null;
  }

  const pathname = url.pathname;

  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (
    decodedPathname.startsWith("//") ||
    decodedPathname.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(decodedPathname)
  ) {
    return null;
  }

  if (
    pathname === "/dang-nhap" ||
    pathname === "/dang-ky" ||
    pathname === "/admin/login" ||
    pathname === "/admin/change-password" ||
    pathname === "/api" ||
    pathname.startsWith("/api/")
  ) {
    return null;
  }

  const destination = `${pathname}${url.search}${url.hash}`;

  if (isStaffRole(role)) {
    return isAdminPath(pathname) ? destination : null;
  }

  if (role === "CUSTOMER") {
    return isAdminPath(pathname) ? null : destination;
  }

  return null;
}

export function resolvePostLoginRedirect(options: {
  role: string;
  mustChangePassword?: boolean;
  next?: string | null;
}): string {
  const { role, mustChangePassword = false, next = null } = options;

  if (mustChangePassword && isStaffRole(role)) {
    return "/admin/change-password";
  }

  return sanitizeNextPath(next, role) ?? getRoleHomePath(role);
}

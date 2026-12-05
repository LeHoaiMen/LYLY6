import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import {
  canRoleAccessPath,
  getRoleHomePath,
  isAdminPath,
  isCustomerOnlyPath,
} from "@/lib/auth/login-redirect";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  const adminArea = isAdminPath(pathname);
  const customerArea = isCustomerOnlyPath(pathname);

  // The legacy admin login URL always redirects to the unified login page.
  if (pathname === "/admin/login") {
    return NextResponse.next();
  }

  if (!session && (adminArea || customerArea)) {
    const loginUrl = new URL("/dang-nhap", request.url);
    loginUrl.searchParams.set(
      "next",
      `${pathname}${request.nextUrl.search}`
    );
    return NextResponse.redirect(loginUrl);
  }

  if (session && !canRoleAccessPath(session.role, pathname)) {
    return NextResponse.redirect(
      new URL(getRoleHomePath(session.role), request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/dat-lich/:path*",
    "/don-hang/:path*",
    "/tai-khoan/:path*",
  ],
};

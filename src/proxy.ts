import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";

const ADMIN_ROLES = new Set(["ADMIN", "MANAGER", "STAFF", "SHIPPER"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // Bảo vệ khu vực Quản trị (cho phép /admin/login truy cập tự do)
  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") {
      return NextResponse.next();
    }
    if (!session) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (!ADMIN_ROLES.has(session.role)) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // Bảo vệ khu vực Khách hàng yêu cầu đăng nhập
  if (pathname.startsWith("/dat-lich") || pathname.startsWith("/don-hang")) {
    if (!session) {
      const loginUrl = new URL("/dang-nhap", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role !== "CUSTOMER") {
      return NextResponse.redirect(
        new URL(ADMIN_ROLES.has(session.role) ? "/admin" : "/", request.url)
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/dat-lich/:path*", "/don-hang/:path*"],
};

import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "lyly6_session";
const SESSION_MAX_AGE_DEFAULT = 60 * 60 * 24 * 7; // 7 ngày (mặc định cho vai trò quản trị/nhân viên)
export const SESSION_MAX_AGE_CUSTOMER_REMEMBER = 60 * 60 * 24 * 30; // 30 ngày (chỉ CUSTOMER chọn ghi nhớ)

export interface SessionPayload {
  userId: string;
  role: string;
  branchId: string | null;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET chưa được cấu hình hoặc quá ngắn");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload,
  maxAgeInSeconds: number | null | undefined = undefined
): Promise<string> {
  // null = session cookie (JWT vẫn cần exp, dùng thời gian ngắn để giảm rủi ro)
  // undefined = mặc định 7 ngày (vai trò quản trị/nhân viên)
  // số dương = thời hạn cụ thể (ví dụ 30 ngày cho CUSTOMER chọn ghi nhớ)
  const expiresIn = maxAgeInSeconds === null ? 60 * 60 : maxAgeInSeconds ?? SESSION_MAX_AGE_DEFAULT;
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${expiresIn}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId !== "string" || typeof payload.role !== "string") {
      return null;
    }
    return {
      userId: payload.userId,
      role: payload.role,
      branchId: typeof payload.branchId === "string" ? payload.branchId : null,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  token: string,
  maxAgeInSeconds: number | null = SESSION_MAX_AGE_DEFAULT
) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // null = session cookie (hết khi đóng trình duyệt, chỉ CUSTOMER không chọn ghi nhớ)
    // undefined hoặc không truyền = mặc định 7 ngày (vai trò quản trị/nhân viên)
    // số dương = thời hạn cụ thể (ví dụ 30 ngày cho CUSTOMER chọn ghi nhớ)
    ...(maxAgeInSeconds !== null ? { maxAge: maxAgeInSeconds } : {}),
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

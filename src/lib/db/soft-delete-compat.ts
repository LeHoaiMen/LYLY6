import { prisma } from "./prisma";

let cached: boolean | null = null;
let inFlight: Promise<boolean> | null = null;

async function columnExists(table: string, column: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ exists: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = ${table}
        AND column_name = ${column}
    ) AS exists
  `;
  return rows[0]?.exists === true;
}

/**
 * Kiểm tra xem migration xóa mềm đã được áp dụng chưa.
 * Khi chưa có cột, mọi truy vấn phải bỏ qua filter/select/omit deletedAt
 * để web vẫn chạy bình thường; khi có cột thì tự động bật lại.
 */
export async function softDeleteReady(): Promise<boolean> {
  if (cached !== null) return cached;
  if (!inFlight) {
    inFlight = (async () => {
      try {
        const [order, customer] = await Promise.all([
          columnExists("Order", "deletedAt"),
          columnExists("CustomerProfile", "deletedAt"),
        ]);
        return order && customer;
      } catch {
        return false;
      } finally {
        inFlight = null;
      }
    })();
  }
  cached = await inFlight;
  return cached;
}

/** `omit` để Prisma không SELECT cột chưa tồn tại. */
export function orderOmit(ready: boolean) {
  return ready ? undefined : { deletedAt: true };
}

export function customerOmit(ready: boolean) {
  return ready ? undefined : { deletedAt: true };
}

/** Điều kiện lọc active/archived, chỉ áp dụng khi cột đã tồn tại. */
export function deletedAtFilter(ready: boolean, archived = false) {
  if (!ready) return {};
  return { deletedAt: archived ? { not: null } : null };
}

let nonceCache: boolean | null = null;

/** Migration nonce xác nhận vị trí đã được áp dụng chưa. */
export async function locationNonceReady(): Promise<boolean> {
  if (nonceCache !== null) return nonceCache;
  try {
    const rows = await prisma.$queryRaw<Array<{ exists: boolean }>>`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'LocationConfirmationNonce'
      ) AS exists
    `;
    nonceCache = rows[0]?.exists === true;
  } catch {
    nonceCache = false;
  }
  return nonceCache;
}

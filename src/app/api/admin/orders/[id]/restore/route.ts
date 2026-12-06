import { NextResponse } from "next/server";
import { AuthError, requirePermission } from "@/lib/auth/rbac";
import {
  assertOrderDetailRole,
  getBranchScope,
} from "@/lib/auth/access-policies";
import { setOrderArchived } from "@/lib/orders/archive";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("order:confirm");
    assertOrderDetailRole(user);
    const branchId = getBranchScope(user);
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) : null;

    const order = await setOrderArchived({
      id,
      branchId,
      actorId: user.id,
      archived: false,
      note,
    });
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể khôi phục đơn hàng" }, { status: 500 });
  }
}

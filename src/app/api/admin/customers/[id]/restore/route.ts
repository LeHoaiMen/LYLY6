import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/lib/auth/rbac";
import { getBranchScope } from "@/lib/auth/access-policies";
import { setCustomerArchived } from "@/lib/customers/archive";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(["ADMIN", "MANAGER", "STAFF"]);
    const branchId = getBranchScope(user);
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) : null;

    const customer = await setCustomerArchived({
      id,
      branchId,
      actorId: user.id,
      archived: false,
      note,
    });
    return NextResponse.json({ customer });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Không thể khôi phục khách hàng" }, { status: 500 });
  }
}

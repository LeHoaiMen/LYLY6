import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";
import { AdminShell } from "@/components/admin/AdminShell";

const ADMIN_ROLES = new Set(["ADMIN", "MANAGER", "STAFF", "SHIPPER"]);

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/admin/login");
  }

  if (!ADMIN_ROLES.has(user.role)) {
    redirect("/");
  }

  if (user.mustChangePassword) {
    redirect("/admin/change-password");
  }

  return (
    <AdminShell user={{ fullName: user.fullName, role: user.role }}>
      {children}
    </AdminShell>
  );
}

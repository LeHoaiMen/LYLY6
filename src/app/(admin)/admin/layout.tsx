import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/rbac";
import { isStaffRole } from "@/lib/auth/login-redirect";
import { AdminShell } from "@/components/admin/AdminShell";

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/dang-nhap?next=%2Fadmin");
  }

  if (!isStaffRole(user.role)) {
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

import { redirect } from "next/navigation";
import { BrandAuthLayout } from "@/components/brand/BrandAuthLayout";
import { UnifiedLoginForm } from "@/components/auth/UnifiedLoginForm";
import { getCurrentUser } from "@/lib/auth/rbac";
import { resolvePostLoginRedirect } from "@/lib/auth/login-redirect";

export const instant = false;

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextParam = Array.isArray(params.next) ? params.next[0] : params.next;

  const user = await getCurrentUser();
  if (user) {
    redirect(
      resolvePostLoginRedirect({
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        next: nextParam ?? null,
      })
    );
  }

  return (
    <BrandAuthLayout
      title="Đăng nhập tài khoản"
      description="Dùng số điện thoại và mật khẩu để đặt lịch, theo dõi đơn hàng và quản lý tài khoản."
    >
      <UnifiedLoginForm nextPath={nextParam ?? null} />
    </BrandAuthLayout>
  );
}

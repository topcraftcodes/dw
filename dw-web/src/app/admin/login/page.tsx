import { AuthLayout } from "@/components/auth/auth-layout";
import { LoginForm } from "@/components/auth/login-form";

export default function AdminLoginPage() {
  return (
    <AuthLayout>
      <LoginForm
        ctaLabel="Login as Administrator"
        portalRole="ADMIN"
        successRedirect="/admin/concerts"
        signupHref="/admin/register"
      />
    </AuthLayout>
  );
}

import { AuthLayout } from "@/components/auth/auth-layout";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <AuthLayout>
      <LoginForm
        ctaLabel="Login as User"
        portalRole="USER"
        successRedirect="/concerts"
        signupHref="/register"
      />
    </AuthLayout>
  );
}

import { RegisterForm } from "@/components/auth/register-form";

export default function AdminRegisterPage() {
  return (
    <RegisterForm
      endpoint="/api/auth/register/admin"
      successRedirect="/admin/login"
      loginHref="/admin/login"
      heading="Admin Sign Up"
    />
  );
}

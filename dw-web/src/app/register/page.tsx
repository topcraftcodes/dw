import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  return (
    <RegisterForm
      endpoint="/auth/register"
      successRedirect="/login"
      loginHref="/login"
    />
  );
}

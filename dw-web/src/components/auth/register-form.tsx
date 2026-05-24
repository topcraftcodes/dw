"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AuthLayout } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { InputWithIcon } from "@/components/auth/input-with-icon";
import { PasswordInput } from "@/components/auth/password-input";

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

/**
 * Register schema:
 *
 * Password min length: 6 (aligned to backend RegisterDto @MinLength(6)).
 * The AUTH_UI_SPEC.md says min 8, but the backend DTO enforces min 6.
 * We align to the backend to avoid false client-side rejections of valid
 * passwords.
 *
 * fullName: collected client-side for UX, min 2 chars, but NOT sent to the
 * API (backend register endpoints only accept { email, password }).
 */
const registerSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "Full name must be at least 2 characters"),
    email: z
      .string()
      .min(1, "Email is required")
      .email("Enter a valid email address"),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface RegisterFormProps {
  /**
   * BFF endpoint to POST to.
   * User signup   → "/api/auth/register"
   * Admin signup  → "/api/auth/register/admin"
   */
  endpoint: string;
  /**
   * Where to redirect on successful registration.
   * User signup   → "/login"
   * Admin signup  → "/admin/login"
   */
  successRedirect: string;
  /**
   * href for the "Already have an account? Login" footer link.
   * User signup   → "/login"
   * Admin signup  → "/admin/login"
   */
  loginHref: string;
  /**
   * Optional page heading override. Defaults to "Sign Up".
   */
  heading?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function RegisterForm({
  endpoint,
  successRedirect,
  loginHref,
  heading = "Sign Up",
}: RegisterFormProps) {
  const router = useRouter();

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    mode: "onTouched",
  });

  const { isSubmitting } = form.formState;

  async function onSubmit(data: RegisterFormValues) {
    // fullName collected for UX but not sent — backend register endpoints
    // only accept { email, password }
    const { fullName, confirmPassword, ...apiPayload } = data;
    void fullName; // suppress unused-variable warning — field is intentionally dropped
    void confirmPassword;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiPayload),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        toast.error(errData.message ?? "Registration failed. Please try again.");
        return;
      }

      toast.success("Account created. Please log in.");
      router.replace(successRedirect);
    } catch {
      toast.error("Registration failed. Please try again.");
    }
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-[420px] space-y-8">
        <h1 className="text-center text-3xl font-bold text-foreground">
          {heading}
        </h1>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            {/* Full Name */}
            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full name</FormLabel>
                  <FormControl>
                    <InputWithIcon
                      leadingIcon={<User className="size-4" />}
                      placeholder="Enter your Full Name"
                      type="text"
                      autoComplete="name"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Email */}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <InputWithIcon
                      leadingIcon={<User className="size-4" />}
                      placeholder="Enter your Email Address"
                      type="email"
                      autoComplete="email"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Password */}
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      placeholder="Create a Password"
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Confirm Password */}
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm Password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      placeholder="Re-enter your Password"
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Submit */}
            <Button
              type="submit"
              variant="tertiary"
              size="xl"
              className="w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create an account"
              )}
            </Button>

            {/* Login link */}
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href={loginHref}
                className="font-medium text-accent hover:underline"
              >
                Login
              </Link>
            </p>
          </form>
        </Form>
      </div>
    </AuthLayout>
  );
}

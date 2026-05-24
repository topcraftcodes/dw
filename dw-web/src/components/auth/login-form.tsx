"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { api, type ApiError } from "@/lib/api";
import { decodeJwt } from "@/lib/decode-jwt";
import { useAuth } from "@/context/auth-context";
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
 * Login schema:
 * - email: required + valid format
 * - password: required only (non-empty).
 *
 * WHY no min-length on password for login:
 *   The spec says min 8, but the backend DTO uses min 6 and seeded accounts
 *   may have passwords shorter than 8 chars. Enforcing min 8 client-side
 *   on the login form would lock out valid users. We only enforce non-empty.
 */
const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface LoginFormProps {
  /** Button label — "Login as User" or "Login as Administrator". */
  ctaLabel: string;
  /**
   * Happy-path redirect target. Used as fallback only.
   * Actual redirect uses the role decoded from the JWT returned by the API,
   * so a USER logging in at /admin/login is still sent to /concerts.
   */
  successRedirect: string;
  /**
   * When provided, renders a "Create an account" footer link pointing to this
   * href. Omit (or leave undefined) to suppress the footer entirely.
   *
   * /login → signupHref="/register"
   * /admin/login → signupHref="/admin/register"
   */
  signupHref?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function LoginForm({ ctaLabel, successRedirect, signupHref }: LoginFormProps) {
  const router = useRouter();
  const { login } = useAuth();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });

  const { isSubmitting } = form.formState;

  async function onSubmit(values: LoginFormValues) {
    try {
      const { data } = await api.post<{ accessToken: string }>("/auth/login", {
        email: values.email,
        password: values.password,
      });

      // Store the token and update auth context state.
      login(data.accessToken);

      // ---------------------------------------------------------------------------
      // Lenient redirect-by-role:
      // Decode the real role from the returned JWT and route accordingly.
      // The successRedirect prop is the happy-path default; the token's role
      // is authoritative. This means a USER who hits /admin/login is silently
      // sent to /concerts rather than being blocked.
      // ---------------------------------------------------------------------------
      const payload = decodeJwt(data.accessToken);
      const destination =
        payload?.role === "ADMIN"
          ? "/admin/concerts"
          : payload?.role === "USER"
            ? "/concerts"
            : successRedirect; // fallback if role is unexpected

      router.replace(destination);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error(apiErr.message ?? "Login failed. Please try again.");
    }
  }

  return (
    <div className="w-full max-w-[420px] space-y-8">
      <h1 className="text-center text-3xl font-bold text-foreground">Login</h1>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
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
                    placeholder="Enter your Password"
                    autoComplete="current-password"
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
            variant="accent"
            size="xl"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Logging in...
              </>
            ) : (
              ctaLabel
            )}
          </Button>

          {/* Sign-up footer — rendered only when signupHref is provided */}
          {signupHref && (
            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href={signupHref}
                className="font-medium text-accent hover:underline"
              >
                Create an account
              </Link>
            </p>
          )}
        </form>
      </Form>
    </div>
  );
}

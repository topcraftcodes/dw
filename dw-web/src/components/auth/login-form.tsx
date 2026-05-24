"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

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
   * Which portal this form belongs to. Sent to the BFF, which rejects the
   * login (no cookie set) if the account's real role does not match — strict
   * portal separation: the User portal accepts only USER accounts, the Admin
   * portal only ADMIN accounts.
   */
  portalRole: "USER" | "ADMIN";
  /**
   * Happy-path redirect target. Used as fallback only; the actual redirect
   * uses the role returned by the BFF (which is guaranteed to equal portalRole
   * on success).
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

export function LoginForm({ ctaLabel, portalRole, successRedirect, signupHref }: LoginFormProps) {
  const router = useRouter();
  const { refresh } = useAuth();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });

  const { isSubmitting } = form.formState;

  async function onSubmit(values: LoginFormValues) {
    try {
      // POST to the BFF — the token stays in an HttpOnly cookie; we only
      // receive the safe { user } payload (never the raw token).
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.email,
          password: values.password,
          portal: portalRole,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        toast.error(errData.message ?? "Login failed. Please try again.");
        return;
      }

      const { user } = (await res.json()) as {
        user: { email: string; role: "USER" | "ADMIN" };
      };

      // Refresh client auth context from /api/auth/me (cookie is now set).
      await refresh();

      // Strict portal separation: the BFF only returns success when the
      // account's role matches this portal, so the role below always equals
      // portalRole. Redirect to that role's home.
      const destination =
        user.role === "ADMIN"
          ? "/admin/concerts"
          : user.role === "USER"
            ? "/concerts"
            : successRedirect;

      router.replace(destination);
    } catch {
      toast.error("Login failed. Please try again.");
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
            variant="tertiary"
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

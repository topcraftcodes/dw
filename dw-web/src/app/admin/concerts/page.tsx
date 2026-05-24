// PLACEHOLDER — replaced by Story 07
"use client";

import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";

/**
 * /admin/concerts — ADMIN role home.
 *
 * Route protection is enforced by proxy.ts (server-side): unauthenticated
 * users are redirected to /login, and wrong-role users are redirected to
 * /concerts — all before this component renders.
 */
export default function AdminConcertsPage() {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-8">
      <h1 className="text-3xl font-bold text-foreground">Admin Concerts</h1>
      <p className="text-muted-foreground">
        Logged in as <span className="font-medium text-foreground">{user.email}</span>
        {" "}— Role: <span className="font-medium text-foreground">{user.role}</span>
      </p>
      <Button variant="outline" onClick={() => void logout()}>
        Logout
      </Button>
    </div>
  );
}

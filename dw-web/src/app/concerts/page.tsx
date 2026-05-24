// PLACEHOLDER — replaced by Story 07
"use client";

import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";

/**
 * /concerts — USER role home.
 *
 * Route protection is enforced by proxy.ts (server-side): unauthenticated
 * users are redirected to /login before this component renders. proxy.ts is
 * the security boundary — there is no client-side guard.
 */
export default function ConcertsPage() {
  const { user, logout } = useAuth();

  // While the /api/auth/me fetch is still in flight, user may briefly be null.
  // proxy.ts prevents unauthenticated access, so this is just a loading flash.
  if (!user) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-8">
      <h1 className="text-3xl font-bold text-foreground">Concerts</h1>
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

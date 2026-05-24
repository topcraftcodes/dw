// PLACEHOLDER — replaced by Story 07
"use client";

import { useAuthGuard } from "@/hooks/use-auth-guard";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";

export default function ConcertsPage() {
  // Guard: must be authenticated. If no token, redirects to /login.
  // If user has ADMIN role (e.g. an admin who navigated here directly),
  // the lenient policy routes them to /admin/concerts.
  const user = useAuthGuard({ requiredRole: "USER" });
  const { logout } = useAuth();

  // Render nothing while the guard is evaluating / redirecting.
  if (!user) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-8">
      <h1 className="text-3xl font-bold text-foreground">Concerts</h1>
      <p className="text-muted-foreground">
        Logged in as <span className="font-medium text-foreground">{user.email}</span>
        {" "}— Role: <span className="font-medium text-foreground">{user.role}</span>
      </p>
      <Button variant="outline" onClick={logout}>
        Logout
      </Button>
    </div>
  );
}

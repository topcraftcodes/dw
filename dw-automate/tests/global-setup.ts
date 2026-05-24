/**
 * global-setup.ts — runs once before the whole Playwright suite.
 *
 * Why: the suite runs serially against the docker `next start` (production)
 * server. Immediately after a container restart the Node process + Prisma
 * connection pool are cold, so the FIRST few tests occasionally exceed their
 * navigation timeout (a different early test fails each run; all pass in
 * isolation). This warms the stack so the first real test pays no cold-start
 * cost, making the full run deterministic.
 *
 * It (1) waits until web + api are reachable, then (2) hits the key routes and
 * the full BFF→api→DB login path a couple of times to JIT/connection-warm them.
 */

const WEB = "http://localhost:3000";
const API = "http://localhost:3001";

async function ping(url: string, init?: RequestInit): Promise<number> {
  try {
    const res = await fetch(url, { redirect: "manual", ...init });
    return res.status;
  } catch {
    return 0;
  }
}

export default async function globalSetup(): Promise<void> {
  // 1. Wait (up to 90s) for both servers to respond.
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    const web = await ping(`${WEB}/login`); // 200 when web is up
    const api = await ping(`${API}/concerts`); // 401 (auth required) means api is up
    if (web === 200 && api !== 0) break;
    await new Promise((r) => setTimeout(r, 1000));
  }

  // 2. Warm the routes the suite hits first + the full login path (twice).
  const routes = [
    "/",
    "/login",
    "/admin/login",
    "/register",
    "/concerts",
    "/admin/concerts",
    "/my-reservations",
    "/admin/history",
  ];
  for (let pass = 0; pass < 2; pass++) {
    await Promise.all(routes.map((r) => ping(`${WEB}${r}`)));
    // Exercise BFF → dw-api → Postgres (warms the connection pool + JWT verify).
    await ping(`${WEB}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "demo@dw.local",
        password: "Demo#2025",
        portal: "USER",
      }),
    });
    await ping(`${WEB}/api/auth/me`);
  }
}

// This file is read by the Prisma CLI for `migrate`, `generate`, and `db seed`.
// It runs via Prisma's built-in TypeScript loader (not ts-node), so it can use
// ESM-style imports as long as the runtime supports them.
import "dotenv/config";
import { defineConfig } from "prisma/config";
import { buildDatabaseUrl } from "./src/config/database.js";

// Derive the connection URL from discrete DB_* vars (or pass through an
// explicit DATABASE_URL override). Injecting into process.env means the CLI
// picks it up via env("DATABASE_URL") if schema.prisma ever references it,
// and also makes it available as DATABASE_URL inside the seed subprocess.
const databaseUrl = buildDatabaseUrl();
process.env["DATABASE_URL"] = databaseUrl;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // `prisma db seed` runs this command.
    // ts-node is already a devDependency (used by NestJS CLI).
    // The seed uses ts-node with the CJS-friendly tsconfig.seed.json.
    // It does NOT import the Prisma 7 generated client (which is pure ESM and
    // has ts-node/Node-24 loader incompatibilities). Instead it uses raw `pg`
    // SQL — clean, no-dependency, fully idempotent.
    //
    // DATABASE_URL is set above and inherited by the seed subprocess, so the
    // seed does not need to read DB_* vars itself — it reads the already-derived
    // DATABASE_URL from process.env (set just above).
    seed: "ts-node --project tsconfig.seed.json --transpile-only prisma/seed.ts",
  },
  datasource: {
    url: databaseUrl,
  },
});

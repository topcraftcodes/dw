#!/bin/sh
# docker-entrypoint.sh
#
# Runs prisma migrate deploy (idempotent — no-ops on an already-migrated DB),
# then prisma db seed (idempotent — ON CONFLICT DO NOTHING in every INSERT),
# before handing off to the application process.
#
# Both commands are safe to re-run on every boot:
#   - migrate deploy: applies only unapplied migrations, skips the rest.
#   - seed: every INSERT uses ON CONFLICT DO NOTHING / DO UPDATE, so duplicate
#     runs produce "Skipped (already exists)" log lines and exit 0.
#
# Why an entrypoint script rather than a separate compose service?
#   A dedicated one-shot migrate service (option c) requires the dw-api
#   container to declare `depends_on: condition: service_completed_successfully`,
#   which works but splits operational concern across two compose service
#   definitions. The entrypoint approach keeps the container self-contained:
#   the same image that runs the API also performs its own schema bootstrap,
#   which is the standard Docker idiom for self-contained services.
#
# Why not compile the seed to JS (option b)?
#   The seed imports pg, bcrypt, and dotenv — plain CommonJS-compatible deps.
#   ts-node --transpile-only with tsconfig.seed.json already works reliably for
#   this (see prisma.config.ts). Re-compiling to JS would require wiring an
#   extra tsc pass in the build stage targeting "commonjs" output and keeping
#   the compiled output path consistent with prisma.config.ts. The entrypoint
#   approach avoids that extra complexity at no meaningful runtime cost.

set -e

echo "[entrypoint] Running prisma migrate deploy..."
npx prisma migrate deploy

echo "[entrypoint] Running prisma db seed..."
npx prisma db seed

echo "[entrypoint] Bootstrap complete — starting application."
exec node dist/src/main.js

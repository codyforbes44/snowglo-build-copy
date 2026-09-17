#!/usr/bin/env bash
# Idempotently apply the Drizzle SQL migrations to the local Miniflare D1
# database that the vinext dev server and the built Worker preview share
# (`.wrangler/state`). Safe to run repeatedly: it is a no-op once the schema
# has been created.
set -euo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

config="dist/server/wrangler.json"
persist=".wrangler/state"
wrangler=(node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js)

if [[ ! -f "${config}" ]]; then
  echo "[seed-local-d1] ${config} missing; running a build to generate the Worker config."
  npm run build
fi

# The dev server auto-creates the D1 database on first request, so a fresh
# checkout may have no tables yet. Detect the schema by checking a core table.
existing="$("${wrangler[@]}" d1 execute DB --local --config "${config}" \
  --persist-to "${persist}" --json \
  --command "SELECT name FROM sqlite_master WHERE type='table' AND name='members'" 2>/dev/null || true)"

if [[ "${existing}" == *'"name": "members"'* || "${existing}" == *'"name":"members"'* ]]; then
  echo "[seed-local-d1] local D1 schema already present; nothing to do."
  exit 0
fi

echo "[seed-local-d1] applying Drizzle migrations to local D1..."
shopt -s nullglob
for migration in drizzle/[0-9]*.sql; do
  echo "[seed-local-d1] applying ${migration}"
  "${wrangler[@]}" d1 execute DB --local --config "${config}" \
    --persist-to "${persist}" --file "${migration}"
done
echo "[seed-local-d1] local D1 is ready."

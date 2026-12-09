#!/usr/bin/env bash
# Requests a service token from the API (rate limited) and saves it as SERVICE_TOKEN in .env.
# Requires curl and Node.js, and the API running on http://localhost:9999.
set -euo pipefail

SERVICE_TOKEN=$(
  curl --silent --fail -X POST http://localhost:9999/v1/auth/service-token \
  -H "Content-Type: application/json" \
  -d '{"username": "erickwendel", "password": "123123", "adminSuperSecret": "AM I THE BOSS?"}' \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>process.stdout.write(JSON.parse(s).serviceToken))")

if grep -q "^SERVICE_TOKEN=" .env 2>/dev/null; then
  # -i.bak works with both GNU sed (Linux, Git Bash) and BSD sed (macOS)
  sed -i.bak "s|^SERVICE_TOKEN=.*|SERVICE_TOKEN=$SERVICE_TOKEN|" .env && rm -f .env.bak
else
  echo "SERVICE_TOKEN=$SERVICE_TOKEN" >> .env
fi

echo "SERVICE_TOKEN saved to .env"

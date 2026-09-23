#!/usr/bin/env bash
# Prints local Supabase values in .env.local format. Paste them into .env.local yourself —
# this script never writes to it.
set -euo pipefail
eval "$(supabase status -o env)"
echo "NEXT_PUBLIC_SUPABASE_URL=${API_URL}"
echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY:-${PUBLISHABLE_KEY:-}}"
echo "SUPABASE_SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY:-${SECRET_KEY:-}}"

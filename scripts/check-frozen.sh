#!/usr/bin/env bash
# Fails if the current branch changes frozen Wave 0 paths relative to <base>.
# Usage: scripts/check-frozen.sh origin/revamp/main
set -euo pipefail
BASE="${1:?usage: check-frozen.sh <base-ref>}"
FROZEN='^(src/lib/|src/ui/|src/shell/|src/app/layout\.tsx$|src/app/globals\.css$|src/app/auth/|src/app/manifest\.ts$|src/app/icons/|src/app/apple-icon\.tsx$|src/app/offline/|src/app/dev/|src/proxy\.ts$|public/sw\.js$|supabase/|tests/contracts/|tests/fixtures/|tests/setup/|eslint\.config\.mjs$|vitest\.config\.mts$|playwright\.config\.ts$|\.github/|scripts/check-frozen\.sh$)'
CHANGED=$(git diff --no-renames --name-only "$BASE"...HEAD | grep -E "$FROZEN" || true)
if [[ -n "$CHANGED" ]]; then
  echo "Frozen paths changed (file a Contract Change Request instead):"
  echo "$CHANGED"
  exit 1
fi
echo "No frozen paths changed."

#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tmp=$(mktemp -d); trap 'rm -f "$tmp/audit.cjs" "$tmp/result.json"; rmdir "$tmp"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w1-b/audit.ts --bundle --platform=node --format=cjs --outfile="$tmp/audit.cjs"
TZ=UTC node "$tmp/audit.cjs" > "$tmp/result.json"
cmp "$tmp/result.json" docs/design/14g6/w1-b/friction.json
printf 'W1-B: JSX reachable controls, 18 conditional action trees, 16 system paths, raw receipts and pinned comparison: OK\n'

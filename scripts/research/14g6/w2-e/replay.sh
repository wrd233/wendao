#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tmp=$(mktemp -d); trap 'rm -f "$tmp/feedback.cjs" "$tmp/feedback.json"; rmdir "$tmp"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w2-e/feedback.ts --bundle --platform=node --format=cjs --outfile="$tmp/feedback.cjs"
TZ=UTC node "$tmp/feedback.cjs" > "$tmp/feedback.json"
cmp "$tmp/feedback.json" docs/design/14g6/w2-e/feedback.json
printf 'W2-E: return / defeat / three horizons, pinned costs, evidence and negative controls: OK\n'

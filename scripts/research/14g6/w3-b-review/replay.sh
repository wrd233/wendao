#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tmp=$(mktemp -d); trap 'rm -f "$tmp/review.cjs" "$tmp/proof.json"; rmdir "$tmp"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w3-b-review/review.ts --bundle --platform=node --format=cjs --outfile="$tmp/review.cjs"
TZ=UTC node "$tmp/review.cjs" > "$tmp/proof.json"
cmp "$tmp/proof.json" docs/design/14g6/w3-b-review/crosscheck.json
printf 'W3-B proposal review: 18 source routes re-counted, 8 boss tiers replayed, identity/cost/decision boundaries and final HTML checked: OK\n'

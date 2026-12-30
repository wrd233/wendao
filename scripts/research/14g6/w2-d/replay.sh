#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
out="$(mktemp -d "${TMPDIR:-/tmp}/wendao-14g6-w2d.XXXXXX")"
trap 'rm -rf -- "$out"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w2-d/automation.ts --bundle --platform=node --format=esm --log-level=error --outfile="$out/test.mjs"
TZ=UTC node "$out/test.mjs" > "$out/automation.json"
cmp "$out/automation.json" docs/design/14g6/w2-d/automation.json
echo 'PASS W2-D · 六阶、九神器、12组熟路对照与负控全部逐字一致'

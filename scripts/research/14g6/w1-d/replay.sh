#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
work="$(mktemp -d "${TMPDIR:-/tmp}/wendao-14g6-w1d.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w1-d/return.ts --bundle --platform=node --format=esm --log-level=error --outfile="$work/test.mjs"
TZ=UTC node "$work/test.mjs" > "$work/return.json"
cmp "$work/return.json" docs/design/14g6/w1-d/return.json
echo 'PASS W1-D · 15 个独立离线窗口、17 次塔战路径、15 次修行路径、9 神器与跨世反例；JSON 字节一致'

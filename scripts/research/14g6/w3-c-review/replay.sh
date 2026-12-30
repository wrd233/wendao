#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
d=$(mktemp -d "${TMPDIR:-/tmp}/wendao-w3-c.XXXXXXXX")
trap 'rm -r "$d"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w3-c-review/audit.ts --bundle --platform=node --format=esm --log-level=error --outfile="$d/main.mjs"
node "$d/main.mjs" > "$d/review.json"
cmp "$d/review.json" docs/design/14g6/w3-c-review/review.json
node -e 'let x=require(process.argv[1]);console.log("W3-C",x.gates.length,"世四印+待选签 /",x.artifacts.length,"神器 /",x.mirrorCases,"镜边界 /",x.roadCases.length,"熟路 /",x.witness.cases.length,"来源 /",x.stale.length,"批次负对照；JSON逐字节一致。")' "$d/review.json"

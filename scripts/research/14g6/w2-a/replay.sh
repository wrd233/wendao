#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/wendao-14g6-decisions.XXXXXXXX")
trap 'rm -r "$tmp"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w2-a/decisions.ts --platform=node --format=esm --bundle --log-level=error --outfile="$tmp/d.mjs"
node "$tmp/d.mjs" > "$tmp/decisions.json"
node "$tmp/d.mjs" --table > "$tmp/VERDICTS.md"
cmp "$tmp/decisions.json" docs/design/14g6/w2-a/decisions.json
cmp "$tmp/VERDICTS.md" docs/design/14g6/w2-a/VERDICTS.md
node -e 'const x=require(process.argv[1]); console.log("W2-A",x.rows.length,"项逐项裁决；V20/V21产权、限额与扫荡负例过；两结晶逐令",x.protection.automatedSweep.approvedTwoOriginalReceipts.join("+"),"；JSON/清册逐字节一致。")' "$tmp/decisions.json"

#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/wendao-14g6-anatomy.XXXXXXXX")
trap 'rm -r "$tmp"' EXIT
./node_modules/.bin/esbuild scripts/research/14g6/w1-c/anatomy.ts --platform=node --format=esm --bundle --log-level=error --outfile="$tmp/a.mjs"
node "$tmp/a.mjs" > "$tmp/anatomy.json"
node "$tmp/a.mjs" --folio > "$tmp/FOLIO.md"
cmp "$tmp/anatomy.json" docs/design/14g6/w1-c/anatomy.json
cmp "$tmp/FOLIO.md" docs/design/14g6/w1-c/FOLIO.md
node -e 'const j=require(process.argv[1]); const s=j.summary; console.log("W1-C",s.totalResources,"科目",s.totalGames,"玩法；同入口标签",s.sharedSourceTagPairs+"/"+s.catalogPairs,"；剑匣正负对照",j.probes.swords.length,"组；同总量错药拒绝",j.probes.recipeNegativeControl.length,"方；档案字节一致。")' "$tmp/anatomy.json"

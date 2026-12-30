#!/usr/bin/env bash
set -euo pipefail
R="$(cd "$(dirname "$0")/../../../.." && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
cd "$R"
for type in manifest evidence; do
  out=beats
  if [[ "$type" == evidence ]]; then out=pacing-evidence; fi
  ./node_modules/.bin/esbuild scripts/research/14g6/w2-b/"$type".ts --bundle --platform=node --format=cjs --define:import.meta.env.DEV=false --log-level=error --outfile="$T/$type.cjs"
  TZ=UTC node "$T/$type.cjs" > "$T/$out.json"
  cmp "$T/$out.json" docs/design/14g6/w2-b/"$out".json
done
node scripts/research/14g6/w2-b/sections.mjs > "$T/sections.md"
node -e "const fs=require('node:fs'), ok=require('node:assert/strict'); ok(fs.readFileSync('docs/design/14g6/w2-b/README.md','utf8').includes(fs.readFileSync(process.argv[1],'utf8').trim()))" "$T/sections.md"
node scripts/research/14g6/w2-b/trace-section.mjs > "$T/trace.md"
node -e "const fs=require('node:fs'), ok=require('node:assert/strict'); ok(fs.readFileSync('docs/design/14g6/w2-b/README.md','utf8').includes(fs.readFileSync(process.argv[1],'utf8').trim()))" "$T/trace.md"
echo 'PASS W2-B 11 beats, unchanged 43 permissions, 3 profiles, 72h misses, preemption and return controls'

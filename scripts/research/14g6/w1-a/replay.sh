#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
cd "$ROOT/scripts/research"
node 14g6/w1-a/entry.mjs | ../../node_modules/.bin/esbuild --bundle --loader=ts --platform=node --format=cjs --define:import.meta.env.DEV=false --log-level=error --outfile="$T/a.cjs"
cd "$ROOT"
TZ=UTC node -r ./scripts/research/14g6/w1-a/clock.cjs "$T/a.cjs" > "$T/density.json"
if [[ "${1:-}" == '--emit' ]]; then
  cat "$T/density.json"
else
  cmp "$T/density.json" docs/design/14g6/w1-a/density.json
  node scripts/research/14g6/w1-a/derive.mjs "$T/density.json" > "$T/signals.json"
  cmp "$T/signals.json" docs/design/14g6/w1-a/signals.json
  echo 'PASS W1-A 0–600 disclosures, matched conditions and D7 natural timelines'
fi

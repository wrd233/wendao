#!/usr/bin/env bash
set -euo pipefail
R="$(cd "$(dirname "$0")/../../../.." && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
cd "$R/scripts/research"
node 14g6/w1-a/entry.mjs continuous | ../../node_modules/.bin/esbuild --bundle --loader=ts --platform=node --format=cjs --define:import.meta.env.DEV=false --log-level=error --outfile="$T/control.cjs"
cd "$R"
TZ=UTC node -r ./scripts/research/14g6/w1-a/clock.cjs "$T/control.cjs" > "$T/result.json"
if [[ "${1:-}" == '--emit' ]]; then cat "$T/result.json"; else cmp "$T/result.json" docs/design/14g6/w1-a/continuous.json && echo 'PASS W1-A 前两小时同档继续在线反事实'; fi

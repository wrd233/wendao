#!/usr/bin/env bash
set -euo pipefail
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]] || { echo 'Node 24 required' >&2; exit 2; }
ROOT=$(cd "$1" && pwd)
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf -- "$T"' EXIT
D="$ROOT/src/engine/nextAction.ts"
if [[ ! -f "$D" ]]; then
  D="$T/no-decision.ts"
  printf 'export const nextAction = undefined;\n' > "$D"
fi
"$ROOT/node_modules/.bin/esbuild" "$HERE/route-matrix.ts" --alias:@v821a="$ROOT" --alias:@v821a-decision="$D" --bundle --platform=node --format=cjs --define:import.meta.env.DEV=false --outfile="$T/audit.cjs" --log-level=warning
node "$T/audit.cjs"

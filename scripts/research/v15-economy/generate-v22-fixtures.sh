#!/usr/bin/env bash
# Run in a detached Node process. Never use browser profiles or a player's save.
set -eu
cd "$(dirname "$0")/../../.."
tmpdir=$(mktemp -d)
trap 'rm -f "$tmpdir/generate.mjs" && rmdir "$tmpdir"' EXIT
node_modules/.bin/esbuild scripts/research/v15-economy/generate-v22-fixtures.ts \
  --bundle --platform=node --format=esm --define:import.meta.env.DEV=false --outfile="$tmpdir/generate.mjs"
TZ=UTC node "$tmpdir/generate.mjs" "$@"

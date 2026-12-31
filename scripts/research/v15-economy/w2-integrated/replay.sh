#!/usr/bin/env bash
# Run from repository root with Node 24 after npm ci. Batches can take hours.
set -euo pipefail
base=scripts/research/v15-economy/w2-integrated
tmp=$(mktemp -d)
export TZ=Asia/Shanghai
bundle() {
  node_modules/.bin/esbuild "$1" --bundle --platform=node --format=esm --define:import.meta.env.DEV=false --outfile="$2"
}
bundle "$base/journey.ts" "$tmp/run.mjs"
for seed in 13 29 41 73 103; do
  pids=()
  for minutes in 5 15 45; do
    node "$tmp/run.mjs" "$minutes" "$seed" > "$tmp/$minutes-$seed.csv" &
    pids+=($!)
  done
  for pid in "${pids[@]}"; do wait "$pid"; done
done
node "$tmp/run.mjs" 15 13 wishlist 0 > "$tmp/wishlist.csv"
for cap in 450 540; do
  # Only vary the initial qi storage cap in the temporary driver.
  grep -q 'cap: openingQiCap' "$tmp/run.mjs"
  sed "s/cap: openingQiCap/cap: $cap/" "$tmp/run.mjs" > "$tmp/control.mjs"
  days=30
  if [ "$cap" = 540 ]; then days=2; fi
  node "$tmp/control.mjs" 15 13 bond "$days" > "$tmp/$cap.csv"
done
bundle "$base/report.ts" "$tmp/report.mjs"
node "$tmp/report.mjs" "$tmp" "$base"

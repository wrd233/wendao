#!/usr/bin/env bash
# Run from the repository root after npm ci. No fixture or expected output is overwritten.
set -euo pipefail
test -x ./node_modules/.bin/esbuild
tmp=$(mktemp -d "${TMPDIR:-/tmp}/wendao-14g4.XXXXXXXX")
printf '14G4 evidence (retained even on failure): %s\n' "$tmp"
printf 'Node: '; node --version
printf 'esbuild: '; ./node_modules/.bin/esbuild --version
trap 'printf "14G4 replay failed; inspect %s\n" "$tmp" >&2' ERR
compile() {
  local group=$1 entry=$2
  ./node_modules/.bin/esbuild "scripts/research/14g4/$entry" --bundle --platform=node --format=esm --outfile="$tmp/$group.mjs"
}
compare() {
  local group=$1 entry=$2 expected=$3
  shift 3
  compile "$group" "$entry"
  node "$tmp/$group.mjs" "$@" > "$tmp/$group.out"
  cmp "$tmp/$group.out" "docs/design/14g4/$expected"
  printf 'PASS: %s\n' "$group"
}
check_tables() {
  local group=$1 entry=$2
  compile "$group" "$entry"
  # These entries by default compare computed output against every stored table;
  # --write is intentionally NOT passed.
  node "$tmp/$group.mjs" > "$tmp/$group.out"
  printf 'PASS (all internal table comparisons): %s\n' "$group"
}
compare w1-a-star w1-a/star-study.ts w1-a/star-summary.json
compare w1-a-entry w1-a/entry-study.ts w1-a/entry-summary.json
compare w1-a-treasure w1-a/treasure-study.ts w1-a/treasure-summary.json
compare w1-a-friction w1-a/friction-study.ts w1-a/friction-summary.json
check_tables w1-b w1-b/audit.ts
compare w1-c w1-c-cave-kiln.ts w1-c/ledger.json
compare w1-d w1-d/audit.ts w1-d/summary.json all
compare w1-e w1-e/sect-meridian.ts w1-e/summary.json
compare w1-f w1-f.ts w1-f-evidence.json
compare w2-a w2-a/hour-matrix.ts w2-a/matrix.json
compare w2-b-stone-pool w2-b/stone-pool.ts w2-b/stone-pool.json
compare w2-b w2-b/audit.ts w2-b/summary.json
compare w2-c w2-c/compare.ts w2-c/summary.json
check_tables w2-d w2-d/rebalance.ts
compare w2-e w2-e/generate.ts wendao-ecosystem-sandbox.html
cp "$tmp/w2-e.out" "$tmp/w2-e.html"
node scripts/research/14g4/w2-e/verify.mjs "$tmp/w2-e.html" > "$tmp/w2-e-verify.json"
printf 'PASS: w2-e offline HTML syntax and DOM behavior\n'
if [ -n "${CHROMIUM_BIN:-}" ]; then
  node scripts/research/14g4/w2-e/verify.mjs "$tmp/w2-e.html" --browser > "$tmp/w2-e-browser.json"
  printf 'PASS: optional Chromium, file://\n'
fi
./node_modules/.bin/vitest run --maxWorkers=1 \
  src/engine/saveEngine.test.ts src/engine/starGuardians/starGuardians.test.ts \
  src/engine/daoMasteryEngine.test.ts src/engine/realmCapEngine.test.ts \
  src/engine/worldBossMetaEngine.test.ts src/engine/reincarnationArtifactEngine.test.ts > "$tmp/w3-a-vitest.log"
printf 'PASS: W3-A existing six test files\n'
printf '14G4 research complete: %s\n' "$tmp"

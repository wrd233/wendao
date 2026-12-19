#!/usr/bin/env bash
# Run from the root of the checkout with Node 24 and the original lock.
# BASE_DIST must be a separate production build of the pinned combined base.
set -euo pipefail
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
: "${BASE_DIST:?Set BASE_DIST to the preserved production build of 2aa5b7a}"
test -f "$BASE_DIST/index.html"
test "$(node -p 'process.versions.node.split(".")[0]')" = 24
root="$(git rev-parse --show-toplevel)"
test "$PWD" = "$root"
base=2aa5b7a2642f356beebad39e4a5ac1768a948130
dir="$(mktemp -d "${TMPDIR:-/tmp}/v825-gates.XXXXXX")"
printf 'EVIDENCE=%s\n' "$dir"
printf '%s\n' "$(git rev-parse HEAD)" > "$dir/source.txt"
step() {
  local name="$1"
  shift
  local begin=$SECONDS
  printf 'Running %s\n' "$name"
  if "$@" > "$dir/$name.log" 2>&1; then
    printf '%s\t0\t%s\n' "$name" "$((SECONDS-begin))" >> "$dir/commands.tsv"
  else
    local status=$?
    printf '%s\t%s\t%s\n' "$name" "$status" "$((SECONDS-begin))" >> "$dir/commands.tsv"
    tail -30 "$dir/$name.log" >&2
    return "$status"
  fi
}
step env node --version
step npm npm --version
step typecheck npm run typecheck
step test npm run test
step tiandao node tiandao/validate.mjs src/data/tiandaoArcs/*.json
step meridian node src/engine/meridianDao/audit.ts
step projection node docs/development/V8-13A/projection-audit.mjs
step build npm run build
step cold node docs/development/V8-22B/qa/audit-cold.mjs "$BASE_DIST" dist
step acceptance node docs/development/V8-25A/verify.mjs
step whitespace git diff --check "$base" HEAD
step status git status --short --untracked-files=all
step scope python3 docs/development/V8-25A/check-scope.py
test ! -s "$dir/status.log"
printf 'Passed gates; evidence at %s\n' "$dir"

#!/usr/bin/env bash
# Run on an already installed, committed isolated worktree.
set -eu
root=$(git rev-parse --show-toplevel)
cd "$root"
base=4bf127b3cf09f86664a554ac1fdfc987b624c88b
: "${1:?absolute path to the frozen post-build baseline}"
: "${2:?new absolute output directory outside the checkout}"
test "$(node -p 'process.versions.node.split(".")[0]')" = 24
case "$1" in /*) ;; *) exit 2;; esac
case "$2" in /*) ;; *) exit 2;; esac
frozen=$(cd "$1" && pwd -P)
out=$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")
case "$out/" in "$root/"*) exit 2 ;; esac
test -f "$frozen/index.html"
test -z "$(git status --porcelain)"
mkdir "$out"
git rev-parse HEAD > "$out/SHA"
git merge-base --is-ancestor "$base" HEAD
failed=0
gate() {
  local name=$1 result=0
  shift
  "$@" > "$out/$name.log" 2>&1 || result=$?
  printf '%s\t%s\n' "$name" "$result" | tee -a "$out/results.tsv"
  if ((result)); then failed=1; fi
}
gate bridge-a node docs/development/V8-26A/bridge.mjs --check docs/development/V8-26A/bridge-fix.jsonl
gate coverage-b node docs/development/V8-26B/firstfix/disk.mjs --strict
gate verify-a node docs/development/V8-26A/verify.mjs
gate verify-b node docs/development/V8-26B/verify.mjs
gate typecheck npm run typecheck
gate test npm run test -- --maxWorkers=2
gate tiandao node tiandao/validate.mjs src/data/tiandaoArcs/*.json
gate meridian node src/engine/meridianDao/audit.ts
gate projection node docs/development/V8-13A/projection-audit.mjs
gate production npm run build
gate cold node docs/development/V8-22B/qa/audit-cold.mjs "$frozen" dist
gate special node docs/development/V8-27A/verify.mjs
gate scope python3 docs/development/V8-27A/scope.py
gate diff git diff --check "$base" HEAD
test -z "$(git status --porcelain)"
exit "$failed"

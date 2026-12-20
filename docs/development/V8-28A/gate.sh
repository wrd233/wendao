#!/usr/bin/env bash
# Node 24. This script only tests a clean branch and writes logs outside it.
set -eu
export LC_ALL=C
root=$(git rev-parse --show-toplevel)
cd "$root"
base=7b56af1abd1c46eb0532b5cd1229b96af355169a
[[ "$(node -p 'process.versions.node.split(".")[0]')" == 24 ]]
[[ "${1:?absolute frozen baseline dist}" == /* && "${2:?new external output dir}" == /* ]]
frozen=$(cd "$1" && pwd -P)
out=$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")
[[ "$out/" != "$root/"* && -f "$frozen/index.html" ]]
[[ -z "$(git status --porcelain)" ]]
mkdir "$out"
git rev-parse HEAD > "$out/HEAD"
git rev-parse HEAD^{tree} > "$out/TREE"
git diff --name-status "$base" HEAD > "$out/scope.paths"
node -v > "$out/node.version"
failed=0
gate() {
  local name=$1 rc=0
  shift
  "$@" > "$out/$name.log" 2>&1 || rc=$?
  printf '%s\t%s\n' "$name" "$rc" | tee -a "$out/results.tsv"
  if ((rc)); then failed=1; fi
}
gate scope bash docs/development/V8-28A/scope.sh
gate dependencies npm ci
gate types npm run typecheck
gate vitest npm run test -- --maxWorkers=2
gate tiandao node tiandao/validate.mjs src/data/tiandaoArcs/*.json
gate meridian node src/engine/meridianDao/audit.ts
gate projection node docs/development/V8-13A/projection-audit.mjs
gate old-guide26 node docs/development/V8-26A/verify.mjs
gate old-ownership26 node docs/development/V8-26B/firstfix/disk.mjs --strict
gate old-relic27 node docs/development/V8-27B/verify.mjs
gate new-quick node docs/development/V8-28A/verify.mjs
gate build npm run build
gate cold node docs/development/V8-22B/qa/audit-cold.mjs "$frozen" dist
[[ -z "$(git status --porcelain)" ]]
exit "$failed"

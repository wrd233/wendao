#!/usr/bin/env bash
# No expected file is generated or updated by this command.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
case "${1:-}" in
  "") mode=all ;;
  --long) mode=long ;;
  --except-long) mode=short ;;
  *) echo '用法：bash scripts/research/14g6/w3-b/replay.sh [--long | --except-long]' >&2; exit 2 ;;
esac
test "$#" -le 1 || exit 2
export TZ=UTC
if [ -x /opt/homebrew/opt/node@24/bin/node ]; then export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; fi
test "$(node -p 'process.versions.node.split(".")[0]')" = 24 || { echo '本次证据使用 Node 24。' >&2; exit 2; }
BASE=14891402409462bacffde61cc5507634e59dd128
for ref in "$BASE" 16ffa8c01428220c970376b94f568203072560a8 01baad0bd137049e746b111cd912eb5243067d86 d2314518422fb958b5a606eda9936bc9508a5b9f; do git cat-file -e "$ref^{commit}"; done
git merge-base --is-ancestor "$BASE" HEAD
test -x ./node_modules/.bin/esbuild || { echo '须先按原锁 npm ci。' >&2; exit 2; }
tmp=$(mktemp -d "${TMPDIR:-/tmp}/wendao-14g6-full.XXXXXX")
case "$(cd "$tmp" && pwd -P)/" in "$(pwd -P)/"*) echo '临时目录不得在仓库内。' >&2; exit 2;; esac
trap 'rm -rf -- "$tmp"' EXIT
export TMPDIR="$tmp"
s=scripts/research/14g6
d=docs/design/14g6
check_json() {
  local src="$1" expected="$2" key="$3"
  ./node_modules/.bin/esbuild "$s/$src" --bundle --platform=node --format=esm --log-level=error --outfile="$tmp/$key.mjs"
  node "$tmp/$key.mjs" > "$tmp/$key.json"
  cmp "$tmp/$key.json" "$d/$expected"
  echo "PASS $key"
}
if [ "$mode" != short ]; then
  bash "$s/w1-a/replay.sh"
  bash "$s/w1-a/control.sh"
fi
if [ "$mode" = long ]; then echo 'PASS W1-A 长轨两路；其余门禁尚须另跑 --except-long。'; exit 0; fi
node "$s/w3-b/inventory.mjs" > "$tmp/files.txt"; tail -1 "$tmp/files.txt"
git diff --check "$BASE"; npm run typecheck
bash "$s/w1-b/replay.sh"
bash "$s/w1-c/replay.sh"
bash "$s/w1-d/replay.sh"
check_json w1-f/anchors.ts w1-f/anchors.json w1-f
bash "$s/w2-a/replay.sh"
bash "$s/w2-b/replay.sh"
check_json w2-c/budget.ts w2-c/budget.json w2-c
bash "$s/w2-d/replay.sh"
bash "$s/w2-e/replay.sh"
node "$s/w2-f/generate.mjs" --check
node "$s/w2-f/verify.mjs" --static-only
if [ -z "${CHROMIUM_BIN:-}" ] && command -v chromium >/dev/null 2>&1; then export CHROMIUM_BIN="$(command -v chromium)"; fi
node "$s/w2-f/verify.mjs" > "$tmp/browser.json"
node - "$tmp/browser.json" "$d/w2-f/browser-verify.json" <<'JS'
const fs=require('node:fs'),check=require('node:assert/strict');
const [actual,saved]=process.argv.slice(2).map(p=>JSON.parse(fs.readFileSync(p)));
check.equal(actual.schema,'14g6.workbench.verify.v1');
check.equal(actual.htmlSha256,saved.htmlSha256,'已登记的浏览器证据须绑定同一份HTML');
check.equal(actual.sourceCount,saved.sourceCount);check.equal(actual.sourceCount,13);
check.deepEqual(actual.results.map(r=>r.viewport),[[1280,800],[390,844]]);
check(actual.results.every(r=>r.actions>0&&r.assertions>0&&r.centerHits>0&&r.horizontalOverflow===0&&r.externalRequests.length===0&&r.consoleOrPageErrors.length===0&&r.storageCalls===0));
check.deepEqual(actual.results,saved.results,'同一脚本的动作、命中与隔离断言须可复现（浏览器版本可不同）');
console.log('PASS Chromium',actual.browser,JSON.stringify(actual.results));
JS
check_json w3-a/challenge.ts w3-a/evidence.json w3-a
bash "$s/w3-b-review/replay.sh"
bash "$s/w3-c-review/replay.sh"
./node_modules/.bin/esbuild "$s/w3-b/contract-check.ts" --bundle --platform=node --format=esm --log-level=error --outfile="$tmp/contract.mjs"
node "$tmp/contract.mjs"
git diff --check "$BASE"; node "$s/w3-b/inventory.mjs" > "$tmp/after.txt"; cmp "$tmp/files.txt" "$tmp/after.txt"
if [ "$mode" = short ]; then echo 'PASS 14G6 非长轨门禁；与同一版本 --long 双通过才是全量。'; else echo 'PASS 14G6 全部研究门禁（未改预期、未运行真实玩家环境、未合并部署）。'; fi

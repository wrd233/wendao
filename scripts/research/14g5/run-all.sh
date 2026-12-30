#!/usr/bin/env bash
# Portable Bash; every research output is rebuilt outside the checkout before comparison.
set -eu
set -o pipefail
export LC_ALL=C TZ=UTC
TOP=$(git rev-parse --show-toplevel)
cd "$TOP"
DIR=docs/design/14g5
SRC=scripts/research/14g5
ESB=./node_modules/.bin/esbuild
BASE=14891402409462bacffde61cc5507634e59dd128
MODE=${1:---full}
case "$MODE" in --w1|--full) ;; *) printf 'usage: bash %s [--full|--w1]\n' "$0" >&2; exit 2;; esac
test -x "$ESB" || { echo 'First run npm ci on the selected source.' >&2; exit 2; }
OUT=$(mktemp -d "${TMPDIR:-/tmp}/wendao-14g5-audit.XXXXXX")
mkdir "$OUT/bin" "$OUT/out" "$OUT/log"
REPORT="$OUT/steps.tsv"
printf 'step\texit\telapsed_ms\toutput\tsha256\n' > "$REPORT"
echo "14G5 audit output: $OUT"
stamp(){ node -p 'Date.now()'; }
digest(){ node -e "const f=require('fs'),c=require('crypto');console.log(c.createHash('sha256').update(f.readFileSync(process.argv[1])).digest('hex'))" "$1"; }
on_exit(){ code=$?; echo "14G5 $MODE exit=$code ; trace $REPORT"; }
trap on_exit EXIT
run(){
  local key artifact start code end sig; key=$1; artifact=$2; shift 2; start=$(stamp)
  set +e
  "$@" > "$OUT/log/$key.stdout" 2> "$OUT/log/$key.stderr"
  code=$?
  set -e
  end=$(stamp); sig=-
  if [ "$artifact" = stdout ]; then artifact="$OUT/log/$key.stdout"; fi
  if [ "$artifact" != - ] && [ -f "$artifact" ]; then sig=$(digest "$artifact"); fi
  printf '%s\t%s\t%s\t%s\t%s\n' "$key" "$code" "$((end-start))" "$artifact" "$sig" | tee -a "$REPORT"
  if [ "$code" -ne 0 ]; then tail -c 3500 "$OUT/log/$key.stderr" >&2; tail -c 500 "$OUT/log/$key.stdout" >&2; return "$code"; fi
}
build(){ run "bundle-$1" "$OUT/bin/$1.cjs" "$ESB" "$SRC/$1.ts" --bundle --platform=node --target=node24 --format=cjs "--outfile=$OUT/bin/$1.cjs" "--metafile=$OUT/bin/$1.meta.json"; }
same(){ run "cmp-$1" "$2" cmp "$2" "$3"; }
stdout_result(){ local key target; key=$1; target=$2; build "$key"; run "$key" stdout node "$OUT/bin/$key.cjs"; same "$key" "$OUT/log/$key.stdout" "$DIR/$target"; }
scope(){
  # NUL lists inspect additions, modifications, deletions, moves (rename detection disabled) and untracked files.
  node - "$BASE" <<'JS'
const cp=require('node:child_process'),base=process.argv[2];
const paths=new Set();
for(const args of [['diff','--name-only','--no-renames','-z',base,'--'],['ls-files','--others','--exclude-standard','-z']]){
 for(const p of cp.execFileSync('git',args,{encoding:'utf8'}).split('\0'))if(p)paths.add(p)
}
if(!paths.size)throw Error('No delivery files relative to base');
for(const p of paths)if(!/^(docs\/design|scripts\/research)\/14g5\//.test(p))throw Error('outside allowed scope: '+p);
console.log('Only design and research files: '+paths.size)
JS
}
run scope stdout scope
run diff-check - git diff --check "$BASE" --
# Native full fights, controls and Q4 are three separate executions. Never derive any from prior CSV.
stdout_result w1-a-guardians data/w1-a-guardians.json
stdout_result w1-b w1-b/results.json
stdout_result w1-c-enemies data/w1-c-enemies.json
stdout_result w1-c-counterchecks data/w1-c-counterchecks.json
build w1-d-matrix
run w1-d-main "$OUT/out/w1-d-battles.csv" node "$OUT/bin/w1-d-matrix.cjs" "--out=$OUT/out"
same w1-d-battles "$OUT/out/w1-d-battles.csv" "$DIR/w1-d-battles.csv"
same w1-d-summary "$OUT/out/w1-d-summary.json" "$DIR/w1-d-summary.json"
run w1-d-controls "$OUT/out/w1-d-controls.csv" node "$OUT/bin/w1-d-matrix.cjs" --controls "--out=$OUT/out"
same w1-d-controls-csv "$OUT/out/w1-d-controls.csv" "$DIR/w1-d-controls.csv"
same w1-d-controls-json "$OUT/out/w1-d-controls.json" "$DIR/w1-d-controls.json"
run w1-d-q4 "$OUT/out/w1-d-q4.json" node "$OUT/bin/w1-d-matrix.cjs" --q4 "--out=$OUT/out"
same w1-d-q4 "$OUT/out/w1-d-q4.json" "$DIR/w1-d-q4.json"
stdout_result w1-e-pillar-window data/w1-e-pillar-window.json
stdout_result w1-f-budget w1-f-budget.json
if [ "$MODE" = --w1 ]; then exit 0; fi
stdout_result w2-a-guardian-kits data/w2-a-guardian-kits.json
stdout_result w2-b-kits w2-b-kits.json
stdout_result w2-c-exams data/w2-c-exams.json
stdout_result w2-d-tracks data/w2-d-tracks.json
stdout_result w3-a-redteam w3-a-redteam.json
stdout_result w2-e-build wendao-combat-archetypes-sandbox.html
build w2-e-verify
run w2-e-verify stdout node "$OUT/bin/w2-e-verify.cjs"
# Browser patch versions may legitimately differ. The actual version remains in the receipt; all other fields must agree.
qa_cmp(){ node - "$OUT/log/w2-e-verify.stdout" "$DIR/data/w2-e-offline-qa.json" <<'JS'
const [out,ref]=process.argv.slice(2),read=p=>JSON.parse(require('fs').readFileSync(p,'utf8'));
const a=read(out),b=read(ref);if(!a.chromium||!b.chromium)throw Error('browser version missing');
console.log('Chromium (observed / frozen evidence):',a.chromium,b.chromium);delete a.chromium;delete b.chromium;
require('node:assert/strict').deepEqual(a,b)
JS
}
run cmp-w2-e-qa "$OUT/log/w2-e-verify.stdout" qa_cmp
audit_files(){ node - "$OUT/bin" "$DIR" "$SRC" <<'JS'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [bin,docs,src]=process.argv.slice(2),mod=new Set();
for(const f of fs.readdirSync(bin).filter(f=>f.endsWith('.meta.json')))for(const inp of Object.keys(JSON.parse(fs.readFileSync(path.join(bin,f))).inputs))mod.add(inp)
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
let scripts=0,localLinks=0;for(const f of walk(src).filter(f=>f.endsWith('.ts'))){assert(mod.has(f),'TypeScript module was never bundled: '+f);scripts++}
for(const f of walk(docs).filter(f=>f.endsWith('.md')))for(const m of fs.readFileSync(f,'utf8').matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)){
 const ref=m[1].split('#')[0];if(!ref||/^[a-z][a-z0-9+.-]*:/i.test(ref))continue;
 assert(fs.existsSync(path.resolve(path.dirname(f),decodeURIComponent(ref))),f+' -> missing '+ref);localLinks++
}
for(const f of [...walk(src),...walk(docs)].filter(f=>/\.(ts|js|sh|md|html|json|csv|txt|tsv)$/.test(f))){
 const text=fs.readFileSync(f,'utf8');if(/^(<<<<<<< |=======\s*$|>>>>>>> )/m.test(text))throw Error('merge marker: '+f)
 // Match Git's default blank-at-eol/space-before-tab policy, including currently untracked files.
 if(text.split('\n').some(l=>/[ \t]+$/.test(l)||/^ +\t/.test(l)))throw Error('whitespace: '+f)
}
console.log(JSON.stringify({compiledModules:scripts,localMarkdownLinks:localLinks}))
JS
}
run inventory-and-local-links stdout audit_files
run typecheck stdout npm run typecheck
run scope-after stdout scope
run diff-check-after - git diff --check "$BASE" --

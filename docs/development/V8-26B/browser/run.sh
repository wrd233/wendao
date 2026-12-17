#!/usr/bin/env bash
set -euo pipefail
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
phase=${1:?baseline, first, r2-integration or final}
dist=${2:?absolute immutable dist}
out=${3:?absolute external browser evidence root}
: "${INPUT_TREE:?corresponding source clone with npm ci}"
: "${PW_PATH:?absolute external playwright path}"
: "${CHROME:?isolated Chromium executable}"
case "$dist:$out:$INPUT_TREE" in /*:/*:/*) ;; *) echo "use absolute paths" >&2; exit 2;; esac
case "$phase" in baseline|first|r2-integration|final) ;; *) echo 'one product phase at a time' >&2; exit 2;; esac
old="$INPUT_TREE/docs/development/V8-25B/browser/journey.mjs"
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$out"
cd "$INPUT_TREE"
node "$old" "$dist" "$out/$phase" 17,42,73 desktop,phone "V826-$phase"
# The same native input sequences remain distinct trials on each frozen pair.
if [[ "$phase" == first ]]; then exit 0; fi
aux="$out"; tag="$phase"; powerprefix='power-'; study="$out/study-final"; tail="$phase"
case "$phase" in
 baseline) tag=base; tail=base; powerprefix='power-base-';;
 r2-integration) aux="$out/r2-extra"; tag=final; tail=r2; study="$out/r2-study";;
esac
mkdir -p "$aux"
natural="$tag-natural"; if [[ "$phase" == baseline ]]; then natural=baseline-natural; fi
node "$old" "$dist" "$aux/$natural" 0 desktop,phone "V826-$phase-natural"
seat="$out/baseline/desktop-17/07-five.v21.json"
fixture="$out/baseline/desktop-17/10-decision.v21.json"
node "$here/seat.mjs" "$dist" "$seat" "$aux/$tag-seat" observe
if [[ "$phase" != baseline ]]; then
 : "${STUDY_INPUT:?actual F1–F5 acquisition save from external evidence}"
 test -f "$STUDY_INPUT"
 node "$here/study.mjs" "$INPUT_TREE" "$STUDY_INPUT" "$study"
 V825_WRITE_FAILURE=1 node "$old" "$dist" "$aux/final-quota" 17 desktop,phone "V826-$phase-quota"
fi
for device in desktop phone; do
 node "$here/power.mjs" "$dist" "$fixture" "$aux/$powerprefix$device" "$device" rich eco still
done
for cut in immediate settled; do
 node "$here/unvisited.mjs" "$dist" "$fixture" "$aux/unvisited-$tag-$cut" "$cut"
done
node "$here/cold-tail.mjs" "$dist" "$out/cold-tail-$tail"
# Native background/foreground capture deliberately remains separate: read README.md.

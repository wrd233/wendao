#!/bin/bash
set -euo pipefail
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
phase=${1:?base, r1 (rejected candidate), first (independent), final}; export INPUT_TREE=${2:?absolute frozen source}; dist=${3:?frozen dist}; raw=${4:?external evidence}; driver="$(cd "$(dirname "$0")" && pwd)"
: "${PW_PATH:?absolute external Playwright}"; : "${CHROME:?native Chromium}"
case "$phase" in base|r1|first|final) ;; *) exit 2;; esac
[[ "$INPUT_TREE" = /* && "$dist" = /* && "$raw" = /* ]]; test ! -e "$raw/$phase"; mkdir -p "$raw/logs"
shards=17,42,73; [[ "$phase" == base || "$phase" == final ]] && shards=17,42,73,0
cd "$INPUT_TREE"
node docs/development/V8-25B/browser/journey.mjs "$dist" "$raw/$phase" "$shards" desktop,phone "V827-$phase"
if [[ "$phase" == r1 ]]; then node docs/development/V8-26B/browser/cold-tail.mjs "$dist" "$raw/r1-cold"; else bash "$driver/aux.sh" "$INPUT_TREE" "$dist" "$raw" "$phase"; fi
if [[ "$phase" != base ]]; then : "${MIRROR_INPUT:?input JSON from signed raw evidence or mk-inputs.py}"; action="$driver/mirror.mjs"; [[ "$phase" == r1 ]] && action="$driver/r1-bench/mirror.mjs"; node "$action" "$INPUT_TREE" "$MIRROR_INPUT" "$raw/$phase-mirror"; fi
if [[ "$phase" == final ]]; then : "${FIELD_INPUT:?from signed raw evidence or mk-inputs.py}"; node "$driver/field.mjs" "$INPUT_TREE" "$FIELD_INPUT" "$raw/final-field"; fi
if [[ ( "$phase" == base || "$phase" == final ) && ! -e "$raw/$phase-first-entry" ]]; then
 node "$driver/early-offline.mjs" "$INPUT_TREE" "$dist" "$raw/base/desktop-17/04-return.v21.json" "$raw/$phase-first-entry";
fi
if [[ ! -e "$raw/$phase-transport" ]]; then node "$driver/transport.mjs" "$INPUT_TREE" "$dist" "$raw/$phase-transport"; fi
node "$driver/verify.mjs" --check "$raw" --phase "$phase"

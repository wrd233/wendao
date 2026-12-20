#!/bin/bash
set -euo pipefail
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
export INPUT_TREE="$1"; dist="$2"; raw="$3"; phase="$4"; driver="$INPUT_TREE/docs/development"
if [[ "$dist" != /* || "$raw" != /* || "$phase" != base && "$phase" != first && "$phase" != final ]]; then exit 2; fi
mkdir -p "$raw" "$raw/logs"
test -d "$dist"; : "${PW_PATH:?external Playwright}"; : "${CHROME:?native installed Chromium}"
cd "$INPUT_TREE"
node "$driver/V8-26B/browser/cold-tail.mjs" "$dist" "$raw/$phase-cold"
if [[ "$phase" != first ]]; then
 src="$raw/base/desktop-17/07-five.v21.json"
 dec="$raw/base/desktop-17/10-decision.v21.json"
 for i in $(seq 1 300); do [[ -s "$dec" ]] && break; sleep 1; done
 test -s "$src"; test -s "$dec"
 node "$driver/V8-26B/browser/seat.mjs" "$dist" "$src" "$raw/$phase-seat" strict
 for device in desktop phone; do
   node "$driver/V8-26B/browser/power.mjs" "$dist" "$dec" "$raw/$phase-power-$device" "$device" rich eco still
 done
 for cut in immediate settled; do node "$driver/V8-26B/browser/unvisited.mjs" "$dist" "$dec" "$raw/$phase-unvisited-$cut" "$cut"; done
 native="$raw/../native-$phase"; mkdir -p "$native/payload"; cp "$driver/V8-25B/browser/native-hidden.cjs" "$native/native-hidden.cjs"; cp -R "$dist" "$native/payload/dist"; cp "$src" "$native/payload/fifth.json"
 CHROME_HEADLESS=1 V825_REVISION="V8-27B $phase" node "$native/native-hidden.cjs" rich eco still
 cp -R "$native/evidence" "$raw/$phase-native"
fi
if [[ "$phase" != base ]]; then V825_WRITE_FAILURE=1 node "$driver/V8-25B/browser/journey.mjs" "$dist" "$raw/$phase-quota" 17 desktop,phone "V827-$phase-quota"; fi

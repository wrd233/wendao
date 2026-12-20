#!/usr/bin/env bash
set -euo pipefail
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
phase=${1:?baseline, round1 or round2}
dist=${2:?absolute frozen production dist}
out=${3:?absolute directory outside the checkout}
case "$phase" in baseline|round1|round2) ;; *) exit 2 ;; esac
[[ "$dist" = /* && "$out" = /* && -f "$dist/index.html" && ! -e "$out/$phase" ]]
if [[ "$phase" != baseline ]]; then
  export V825_BASE_INPUTS="$out/baseline"
  test -f "$V825_BASE_INPUTS/desktop-17/input.v21.json"
fi
# Fresh process per sample: keep the real gestures and video without overlapping memory pressure.
for device in desktop phone; do
  for seed in 17 42 73; do
    V8_DEVICES="$device" V8_SEEDS="$seed" node docs/development/V8-25A/browser-runs.mjs "$phase" "$dist" "$out"
  done
done
node docs/development/V8-26A/browser-cold.mjs "$phase" "$dist" "$out"
node docs/development/V8-26A/browser-resilience.mjs "$phase" "$dist" "$out"
if [[ "$phase" = round2 ]]; then
  V826_POWER_INPUT="$out/baseline/desktop-17/decision.v21.json" \
    node docs/development/V8-26A/browser-power.mjs "$phase" "$dist" "$out"
fi

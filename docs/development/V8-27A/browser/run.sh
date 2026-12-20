#!/usr/bin/env bash
# CWD is the verified stage source checkout. No writes into production or previous results.
set -euo pipefail
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
[[ "$(node -p 'process.versions.node.split(".")[0]')" = 24 ]]
phase=${1:?baseline|round1|round2}; dist=${2:?absolute frozen dist}; out=${3:?absolute evidence root}; natural=${4:?absolute original checkpoint-realm-10.json}; common=${5:?absolute unchanged combined BASE checkout}
case "$phase" in baseline|round1|round2) ;; *) exit 2 ;; esac
[[ "$dist" = /* && "$out" = /* && "$natural" = /* && "$common" = /* && -f "$dist/index.html" && -f "$natural" && ! -e "$out/$phase" ]]
kit="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$out/$phase"
node "$kit/dist.mjs" "$dist" "$out/$phase/dist.json"
[[ "$phase" = baseline ]] || export V825_BASE_INPUTS="$out/baseline"
for device in desktop phone; do
  node "$kit/first-native.mjs" "$phase" "$dist" "$out" "$natural" "$device"
  for floor in 26 29 31; do node "$kit/first-native.mjs" "$phase" "$dist" "$out" "$natural" "$device" "$floor"; done
  # Consumption proof deliberately uses the SAME frozen ordinary B APIs across all arms.
  node "$kit/study.mjs" "$phase" "$device" "$out" "$common"
done
# A full ordinary journey takes longer. Both native high-floor contexts are already closed.
for device in desktop phone; do
  for seed in 17 42 73; do
    V8_DEVICES="$device" V8_SEEDS="$seed" node docs/development/V8-25A/browser-runs.mjs "$phase" "$dist" "$out"
  done
done
node docs/development/V8-26A/browser-cold.mjs "$phase" "$dist" "$out"
node docs/development/V8-26A/browser-resilience.mjs "$phase" "$dist" "$out"
if [[ "$phase" = round2 ]]; then
  V826_POWER_INPUT="$out/baseline/desktop-17/decision.v21.json" node docs/development/V8-26A/browser-power.mjs "$phase" "$dist" "$out"
fi
node "$kit/check.mjs" --check "$out" "$phase"

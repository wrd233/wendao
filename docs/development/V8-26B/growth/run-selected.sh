#!/usr/bin/env bash
set -eu
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
ROOT=$1; SCRIPTS=$2; OUT=$3; PHASE=$4; shift 4
mkdir -p "$OUT"
one(){ local seed=$1 route=$2; local name="$PHASE-$route-$seed"; node "$SCRIPTS/routes.mjs" --source "$ROOT" --phase "$PHASE" --route "$route" --seed "$seed" --out "$OUT/$name" >"$OUT/$name.log" 2>&1 ||{ sed '/^data:text/d' "$OUT/$name.log"|awk '{print substr($0,1,330)}'|tail -15; exit 1; }; tail -1 "$OUT/$name.log"; }
export ROOT SCRIPTS OUT PHASE; export -f one
for seed in "$@"; do for route in traditional free adaptive; do printf '%s\n' "$seed" "$route"; done; done | xargs -n2 -P2 bash -c 'one "$0" "$1"'

// Always produce a new run in a fresh output directory. Nothing is overwritten.
import assert from 'node:assert/strict'
import { run } from './browser-common.mjs'
import { play } from './browser-play.mjs'

const phase = process.argv[2] || 'final'
assert(['round1','final','lesson','smoke'].includes(phase))
const all = ['desktop','phone','still','reduced']
const lanes = process.argv.length > 3 ? process.argv.slice(3) :
  phase === 'final' ? all : all.slice(0,2)
assert(lanes.every(lane => all.includes(lane)) && new Set(lanes).size === lanes.length)
await run(phase,lanes,play)

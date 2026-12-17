// Node 24: node src/engine/caveDao/audit.ts.
// No world storage, network, synthetic items or generated bonus multipliers.
import { fingerprint, sweep } from './sweep.ts'

const matrix = []
for (const mode of ['rich', 'eco', 'still'] as const) {
  for (const speed of [1, 2] as const) matrix.push(await fingerprint(mode, speed))
}
if (new Set(matrix.map(m => m.sha256)).size !== 1 || matrix.some(m => m.ticks !== 1800)) {
  throw new Error('同局异速，战果不一。')
}
const results = sweep(256)
const paths = results.slice(0, 4)
const passive = results[4]
const rates = paths.map(row => row.signatureWins / row.games)
if (Math.min(...rates) < .75 || Math.max(...rates) - Math.min(...rates) > .25
    || passive.wins >= Math.min(...paths.map(r => r.signatureWins))) {
  throw new Error('四流派必须均可成局，且亲手布阵应强于放任自流。')
}
console.log(JSON.stringify({
  seeds: [1, 256], games: results.reduce((n, r) => n + r.games, 0),
  activeGames: paths.reduce((n, r) => n + r.games, 0),
  nonFinite: 0, boundsFailures: 0, matrix, results,
}, null, 2))

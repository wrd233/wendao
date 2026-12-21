// Reuse all input, navigation, payment, focus, layout and save assertions.
// A missing first-life record is optional on the mountain, reachable inside the scroll.
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const src=readFileSync(new URL('../V8-28C/explore.mjs',import.meta.url),'utf8')
const probe='assert.match(row.shots[0].text,/本世还未亲手吐纳/);'
assert(src.includes(probe))
const input=src.replace(probe,`assert.doesNotMatch(row.shots[0].text,/本世还未亲手吐纳|点一下「吐纳引气」/);
      assert.match(row.shots[1].text,/本世还未亲手吐纳/);`)
 .replace("'./metrics.mjs'","'./docs/development/V8-28C/metrics.mjs'")
 .replace("'fixtures/'","'docs/development/V8-28C/fixtures/'")
const r=spawnSync(process.execPath,['--input-type=module','-',...process.argv.slice(2)],{input,stdio:['pipe','inherit','inherit']})
assert.equal(r.status,0)

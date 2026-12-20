// Usage: node docs/development/V8-26A/routes.mjs --seed 17 --route traditional --out /absolute/new-directory
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join,isAbsolute,relative,sep} from 'node:path'
import {tmpdir} from 'node:os'
import {prepareGame} from './lives/prepare-game.mjs'
import {run} from './lives/run.mjs'
import {checkRun} from './lives/check.mjs'
const a=process.argv.slice(2),v=(k,d)=>a.includes(k)?a[a.indexOf(k)+1]:d
const source=resolve(v('--source',process.cwd())),seed=Number(v('--seed',17)),route=v('--route','traditional')
assert(Number.isSafeInteger(seed)&&['traditional','free','adaptive'].includes(route))
const afterReturnRoute=v('--after-return-route');assert(!afterReturnRoute||['traditional','free','adaptive'].includes(afterReturnRoute))
const dest=v('--out'),out=dest?resolve(dest):await mkdtemp(join(tmpdir(),'wendao26-route-'))
assert(!dest||isAbsolute(dest));assert(relative(source,out).startsWith('..'+sep),'new external output directory only');if(dest)await mkdir(out)
const binary=join(out,'native-engine.mjs'),sha=await prepareGame(source,binary)
await run({source,binary,out,seed,route,afterReturnRoute,profile:null,arm:'adopt',phase:'tuned',mode:a.includes('--ten-lives')?'decade':'route'})
const row=await checkRun(out);console.log(JSON.stringify({out,sourceEngine:sha,seed,route,life:row.life,stage:row.stage,firstLoss:row.firstLossCause,
  finalOriginal:row.terminal.wood?.phase??null,days:row.wallMs/86400000,foregroundMinutes:row.activeMs/60000,routeSHA:row.eventsSHA}))

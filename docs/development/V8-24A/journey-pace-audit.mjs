// Exercise a public read model against pre/post receipts captured on a real life, not chart assumptions.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFile,mkdtemp,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
const [run,outputParent=tmpdir()]=process.argv.slice(2)
assert(run,'node journey-pace-audit.mjs FULL_EVIDENCE_DIR [external-output-parent]')
const root=fileURLToPath(new URL('../../../',import.meta.url)),read=async p=>JSON.parse(await readFile(p,'utf8'))
const bundle=await build({stdin:{contents:`
export {readLongJourneyPace,captureLongJourneyReturn} from './src/engine/firstJourney/longJourneyPace';
export {parseSave,serializeSave} from './src/engine/saveEngine';
`,resolveDir:root},bundle:true,format:'esm',platform:'node',write:false,define:{'import.meta.env.DEV':'false'}})
const g=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const result=[]
for(const [seed,hours] of [[17,2],[1949,12],[3571,2]]){
  const d=join(run,'runs','active-'+seed+'-'+hours)
  const cp=await read(join(d,'checkpoint-first-missing-wonder.json')), final=await read(join(d,'journey-active-fork.json')),events=await read(join(d,'journey-active-trace.json'))
  const capture=(raw,at,intent='ascend')=>{
    const a=g.parseSave(raw,at);assert(a)
    const s={...a,saveEpoch:1}, orig=g.serializeSave(s,at)
    const point=g.captureLongJourneyReturn(s,at,intent), window=g.readLongJourneyPace([point]);
    assert.equal(g.serializeSave(s,at),orig);return {point,window}
  }
  const mode=JSON.parse(cp.bytes), missing=capture(cp.bytes,mode.lastSavedAt), complete=capture(final.bytes,final.now)
  assert.equal(missing.window.opportunity?.action,'challenge-for-fixed-plan','journey.real.missing-wonder')
  assert.equal(complete.window.opportunity?.action,'review-breakthrough','journey.real.ready-gate')
  const fight=events.find(e=>e.action==='check-blueprint-earned'&&e.atMs>=cp.atMs)
  assert(fight&&fight.before===0&&fight.after===1&&fight.result==='victory','journey.real.fixed-result')
  const quiet=capture(cp.bytes,mode.lastSavedAt,'observe')
  assert(quiet.window.opportunity===null&&quiet.window.forcedGlobalWaitMs===null)
  const invalidated=g.readLongJourneyPace([missing.point,{...complete.point,epoch:2}])
  assert.equal(invalidated.observedMs,0)
  result.push({seed,hours,source:missing.window.reason,next:missing.window.opportunity.action,actual: fight,
    verifiedReady:complete.window.opportunity.action,quiet:quiet.window,worldChangeInvalidates:invalidated.observedMs===0})
}
const out=await mkdtemp(join(resolve(outputParent),'v824-pace-'))
await writeFile(join(out,'consumer.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({out,trajectories:result.length}))

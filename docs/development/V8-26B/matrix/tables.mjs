// Extract reusable CSV and a short, non-interactive report. Source rows, not prose, remain authoritative.
import assert from 'node:assert/strict'
import {join,isAbsolute,relative} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'
import {here,json,write} from './io.mjs'
const out=process.argv[2];assert(out&&isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'))
const r=await json(join(out,'analysis.json'))
const cell=(v)=>v==null?'':('"'+(typeof v==='object'?JSON.stringify(v):String(v)).replaceAll('"','""')+'"')
const csv=(file,columns,rows)=>writeFile(join(out,file),[columns.join(','),...rows.map(row=>columns.map(k=>cell(row[k])).join(','))].join('\n')+'\n')
await csv('cells.csv',['context','block','floor','realm','build','n','w','slain','timeout','wilson95','winTicks','slainTicks','timeoutTicks','medianKills','medianHp','medianEnemyHp','medianTaken','realContacts','misses','riskyNativeDecisions'],r.cells)
const effects=['context','block','floor','build','key','n','plus','minus','bothWin','bothLost','nativeContact','trajectory','labelOnly','changedHP','changedTimes','changedHits','discordantSignP','paired95','winTicksDifference','lossTicksDifference','damageDifference']
await csv('same-budget-ablation.csv',effects,r.effects)
await csv('adaptive-vs-same-tape.csv',[...effects,'commands'],r.adaption)
await csv('pressure-and-attrition.csv',Object.keys(r.coverage[0]),r.coverage)
await csv('hybrid-vs-both-parents.csv',Object.keys(r.hybrids[0]),r.hybrids)
await csv('reversals.csv',['a','b','favour','against','validation','heldout','replicated','score'],r.reversals)
await csv('blind-loadouts.csv',['context','block','floor','rep','build','pairSeed','fitSeed','reason','ticks'],r.blind.flatMap(b=>b.samples.map(s=>({...s,context:b.context,block:b.block,floor:b.floor}))))
const selected=[],different=new Set()
for(const x of r.reversals){if(!x.replicated)continue;const k=[x.favour,x.against].sort().join('/');if(different.has(k))continue;different.add(k);selected.push(x);if(selected.length===4)break}
for(const x of r.reversals){if(selected.length>=4)break;if(!selected.includes(x))selected.push(x)}
const m=new Map();for(const x of r.effects){const z=m.get(x.key)??{fights:0,geometry:0,hits:0,tagOnly:0,wonOnly:0,lostOnly:0}
 z.fights+=x.n;z.geometry+=x.trajectory;z.hits+=x.nativeContact;z.tagOnly+=x.labelOnly;z.wonOnly+=x.plus;z.lostOnly+=x.minus;m.set(x.key,z)}
const a=r.adaption.reduce((s,x)=>{s.more+=x.plus;s.less+=x.minus;s.sameDamage+=x.n-x.nativeContact;s.controls+=x.commands;s.bouts+=x.n;return s},{more:0,less:0,sameDamage:0,controls:0,bouts:0})
const p=r.passive.reduce((s,x)=>{s.autoWins+=Number(x.auto.win);s.idleWins+=Number(x.idle.win);s.autoOnly+=Number(x.auto.win&&x.activeWins===0);s.manualOnly+=Number(!x.auto.win&&x.activeWins===x.activeN);return s},{autoWins:0,idleWins:0,autoOnly:0,manualOnly:0})
await write(join(out,'headlines.json'),{counts:r.counts,controls:r.controls,pressure:r.coverage,perPaidHand:Object.fromEntries(m),adaptive:a,passive:{cells:r.passive.length,...p},
	blind:r.blind.map(({context,block,w,publicChosenArm,chosenVersusBlind})=>({context,block,w,publicChosenArm,publicChoiceMinusBlind:chosenVersusBlind.diff})),
	reversals:selected.map(({a,b,favour,against,validation,heldout,replicated})=>({a,b,favour,against,validation,heldout,replicated}))})

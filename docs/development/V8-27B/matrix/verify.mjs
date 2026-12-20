import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync,appendFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {E,json,lock,closureId,closure,here,mount} from './runtime.mjs'
import {key,jobs,arms,families,stages,policies,seedList,spec,hash,holdout,when} from './protocol.mjs'
import {setup,tape,fight} from './fight.mjs'
export function records(out,partial=false){
 const files=readdirSync(join(out,'runs')).filter(f=>/^part-[0-9]+-of-[0-9]+.jsonl$/.test(f)).sort()
 const known=json(join(out,'matrix-lock.json')),all=new Map
 for(const file of files){
  const [_,n,d]=file.match(/^part-(\d+)-of-(\d+)\.jsonl$/),expected=jobs().filter((v,i)=>i%(+d)===+n)
  const lines=readFileSync(join(out,'runs',file),'utf8').split('\n');assert.equal(lines.pop(),'','unfinished write')
  if(!partial)assert.equal(lines.length,expected.length,file+' incomplete')
  for(const [i,line] of lines.entries()){
    const x=JSON.parse(line);assert.equal(x.k,key(...expected[i]));assert.equal(x.engine,known.engine);assert.equal(x.protocol,known.protocol)
    assert(!all.has(x.k));assert.equal(x.seal,hash([x.k,x.stock,x.input,x.rows]));assert.deepEqual(x.rows.map(r=>r.arm),arms)
    assert.equal(new Set(x.rows.map(r=>r.roster)).size,1,'enemy differed');all.set(x.k,x)
  }
 }
 if(!partial)assert.equal(all.size*arms.length,spec.count);return all
}
export function verifyStock(out,f,s){
 const file=join(out,'stock',f+'-'+s+'.json'),bytes=readFileSync(file,'utf8'),x=JSON.parse(bytes),ix=x.stock.map(o=>o.id)
 assert.equal(new Set(ix).size,3);assert.deepEqual(x.stock.map(o=>o.aspect27??0),[0,1,2]);assert(x.ledger.every(t=>Object.values(t.cost.herbs).every(n=>n>=0)))
 const base=E.parseSave(x.common,when);assert(base);assert.equal(base.reincarnationCount,s==='reunion'?1:0)
 const notes=[];for(const arm of arms){
  const p=x.parts[arm],y=E.parseSave(p.save,when);assert(y);const o=y.relicLifetime.items.find(o=>o.id===p.uid)
  const must=['old','borrow'].includes(arm)?x.old:ix[arm.endsWith('1')?1:arm.endsWith('2')?2:0]
  assert(o&&o.id===must&&o.source===p.src&&o.phase==='body'&&Object.values(y.relicLifetime.slots).includes(o.id),'matrix-original-identity-mismatch')
  const debit=[base.spiritStones-y.spiritStones,base.relicEssence-y.relicEssence];assert.deepEqual(debit,arm==='borrow'?[48,4]:[0,0]);assert.deepEqual(debit,p.debit)
  assert.equal(o.enhance??0,({first:0,formed:3,reunion:5})[s]);if(arm==='borrow')assert(o.study26.lessons.some(t=>t.originId===p.donor&&t.recipientId===p.uid))
  notes.push(p.uid)
 }
 assert.equal(notes.length,7);return [x,hash(bytes)]
}
export async function check(out,{all=false,power=false,cross=false,slice=0,slices=1,journal=null}={}){
 assert.deepEqual(json(join(out,'preregistration.json')),spec);const known=json(join(out,'matrix-lock.json'))
 if(!cross)lock(out);else {for(const [file,d] of Object.entries(known.scripts))assert.equal(hash(readFileSync(join(here,file))),d,'wrong experiment: '+file)}
 const sets=records(out),stocks=new Map,diffFiles=[...new Set([...Object.keys(known.files),...Object.keys(closure)])].sort().filter(f=>known.files[f]!==closure[f])
 const raw=[], completed=new Map(),stamp=hash([closureId,known.protocol,all,power,slice,slices])
 if(journal&&existsSync(journal)){
   const lines=readFileSync(journal,'utf8').split('\n');assert.equal(lines.pop(),'','partial verifier receipt: preserve and copy only complete receipts')
   for(const ln of lines){const v=JSON.parse(ln);assert.equal(v.stamp,stamp);assert(!completed.has(v.k));completed.set(v.k,v)}
 }
 if(power)mount(json(join(out,'stock','water_mirror-first.json')).common)
 let i=0,count=0,triple=0
 const result=(q)=>{const {physics,trace,...rest}=q;return [q.trace,q.physics,hash(rest)]}
 for(const args of jobs()){
  const [f,s,floor,p,r]=args,k=key(...args),kStock=f+'-'+s,rec=sets.get(k)
  if(!stocks.has(kStock))stocks.set(kStock,verifyStock(out,f,s))
  const [stock,stockId]=stocks.get(kStock);assert.equal(rec.stock,stockId)
  // One preselected circumstance per family × stage × policy (public/holdout and both tape seeds rotate).
  const idx=families.indexOf(f)+3*stages.indexOf(s)+7*policies.indexOf(p)
  const sample=+floor===(power?holdout[idx%holdout.length]:[...spec.publicFloors,...holdout][idx%22])&&r===seedList[idx%2]
  if(i++%slices!==slice||!all&&!sample)continue
  if(completed.has(k)){const v=completed.get(k);assert.equal(v.seal,rec.seal);assert.equal(v.rows.length,7);raw.push(...v.rows);count+=7;triple+=v.triples;continue}
  const journalRows=[];let journalTriples=0
  const controls=tape(stock,floor,p,r);assert.equal(hash(controls),rec.input,'controller replay drift')
  for(const [j,arm] of arms.entries()){
   const rr=fight(stock,arm,floor,p,r,controls),g=rec.rows[j];assert.deepEqual(rr,g,'source replay drift: '+k+'/'+arm)
   raw.push(result(rr));journalRows.push(result(rr));count++
   if(power&&sample){
    let stable;for(const mode of ['rich','eco','still']){
     assert(E.setPowerMode(mode));assert.equal(E.powerProfile().ink,({rich:1,eco:.5,still:0})[mode]);const again=fight(stock,arm,floor,p,r,controls)
     assert.deepEqual(again,g,'power-profile replay drift');if(stable)assert.deepEqual(again,stable);stable=again
    }triple++;journalTriples++
   }
  }
  if(journal)appendFileSync(journal,JSON.stringify({k,stamp,seal:rec.seal,rows:journalRows,triples:journalTriples})+'\n')
 }
 assert(count);return {checkedGroups:count/7,checkedBattles:count,total:sets.size*arms.length,powerTriples:triple,slice,slices,priorEngine:known.engine,currentEngine:closureId,diffFiles,rowsDigest:hash(raw)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2),at=v=>args[args.indexOf(v)+1],out=resolve(args.includes('--check')?at('--check'):args.at(-1))
 if(args.includes('--negative')){
  const x=json(join(out,'stock','water_mirror-first.json'));x.parts.facet1.uid=x.parts.facet2.uid
  try{setup(x,'facet1',45,'read',false)}catch(e){if(e.message==='matrix-original-identity-mismatch'){console.error('matrix-original-identity-mismatch');process.exit(1)}throw e}
  throw new Error('negative wrongly accepted')
 }
 console.log(JSON.stringify(await check(out,{all:args.includes('--all'),power:args.includes('--power'),cross:args.includes('--cross'),slice:args.includes('--slice')?+at('--slice'):0,slices:args.includes('--slices')?+at('--slices'):1,journal:args.includes('--journal')?at('--journal'):null})))
}

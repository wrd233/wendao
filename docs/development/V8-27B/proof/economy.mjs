// Admitted-distribution audit, NOT wins, naturally earned currency or 30-day routes.
// All 12,000 game seeds/policies and a disjoint evaluation slice are fixed before running.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {resolve,join,relative} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {engine} from '../../V8-22B/combat/api.mjs'
const E=await engine("export * from './src/engine/treasures27/aspect';export * from './src/engine/battleRewards/origin23';export {applyGrowth} from './src/engine/natalCraft/growth';export {stocks,ore} from './src/data/natalCraft/lifetimeGrowth/templates'")
const clock=1798471800000,T=process.argv.includes('--pilot')?48:12000
const meta={seeds:'i=0..11999, (Math.imul(i,2654435761)+1)>>>0; 0..9599 public, 9600..11999 held out',budget:'Declared capital of 40000 stones/1000 each local herb. Admitted distribution, not live advancement or independent roll count.',series:'same directed x12, second directed x6, field x6; keep special. Seven species rotate by i%7. Checks at draws 11/12/18 before target/keep switches.'}
const seven=Object.keys(E.stocks),natural=[['relic_silk_sword',4],['relic_iron_cleaver',5],['relic_venom_gourd',23],['relic_earth_seal',26],['relic_jiuxiao_armor',29],['relic_water_mirror',31]]
const grant=(s,k,level,batch='frontier')=>({...s,...E.collectWithOrigin(s,[k],E.awardOrigin23(s,'tower',String(level),batch))})
const mark=(s,k)=>E.aspect27(s.relicLifetime.items.find(o=>o.species===k))
const live=(s,cmd)=>{const r=E.applyGrowth(s,cmd);assert(r.ok,r.reason);assert.equal(s.spiritStones-r.patch.spiritStones,r.receipt.cost.stones);return [{...s,...r.patch},r.receipt]}
const hash=x=>createHash('sha256').update(x).digest('hex')
function world(i){
 const seed=(Math.imul(i,2654435761)+1)>>>0, k=seven[i%7],t=E.stocks[k]
 const fresh=E.createInitialState(clock,E.seededRandom(seed)),s0={...fresh,realmIndex:4,bestTowerWave:31,spiritStones:40000,herbs:Object.fromEntries(Object.values(E.ore).map(x=>[x,1000]))}
 let s=s0,key=E.worldSeed27(s),nat=[]
 for(const [species,floor] of natural){s=grant(s,species,floor);nat.push(mark(s,species))}
 assert.equal(key,s.relicLifetime.worldSeed27)
 if(i%131===0){
   for(const [j,[species,floor]] of natural.entries()){
    const r=grant(s0,species,floor+2,'recover27-'+species);assert.equal(mark(r,species),nat[j])
    assert.deepEqual(grant(s,species,floor).relicLifetime,s.relicLifetime)
   }
 }
 const draws=[],costs=[0,0],controls=[]
 for(let n=1;n<=24;n++){
  const directed=n<=18,target=t[n<=12?0:1],cmd={kind:'smith',species:k,method:directed?'directed':'field',keep:'special',...(directed?{target}:{})}
  const [a,r]=live(s,cmd);assert.equal(n,r.serial)
  if(i%131===0&&[11,12,18].includes(n)){
   const parsed=E.parseSave(E.serializeSave(s,clock),clock+4747);assert(parsed)
   const [rerun,rr]=live(parsed,cmd);assert.deepEqual(rr,r)
   assert.deepEqual(JSON.parse(JSON.stringify(rerun.relicLifetime)),JSON.parse(JSON.stringify(a.relicLifetime)))
   const [,alt]=live(s,{...cmd,keep:'all'});assert.equal(alt.trait,r.trait);assert.equal(alt.aspect27,r.aspect27);controls.push(n)
  }
  if(r.aspect27){assert(r.target);assert.equal(a.relicLifetime.items.find(o=>o.id===r.target).aspect27,r.aspect27)}
  costs[0]+=r.cost.stones;costs[1]+=r.cost.herbs[E.ore[k]]
  draws.push([r.trait,r.aspect27??0,Number(!!r.target)]);s=a
 }
 return [i,seed,key,s0.caveLeylines.slice(0,3).map(p=>[p.row,p.col,p.kind]),nat,k,draws,costs,controls]
}
function stats(rows){
 const count=rows.length,worlds=new Set,layouts=new Set,keys=new Set,patterns=new Set,seqs=new Set, fw=[],ft=[],dup=[],dry=[],ret=[],cost=[0,0]
 const species=Object.fromEntries(seven.map(x=>[x,{worlds:0,natural:[0,0,0],paid:[0,0,0]}]))
 let censoredDesired=0,censoredAny=0,reload=0,receipts=0
 for(const [i,seed,key,map,marks,k,draws,pair,ctl] of rows){
  worlds.add(seed);layouts.add(JSON.stringify(map));keys.add(key);patterns.add(marks.join(''));seqs.add(JSON.stringify([marks,k,draws]));reload+=ctl.length
  const bucket=species[k];bucket.worlds++;marks.forEach((v,j)=>species[natural[j][0]].natural[v]++)
  const current=new Set;let meaningful=0,desired=0,twice=0,longest=0,blank=0,retained=0
  for(const [j,[trait,asp,kept]] of draws.entries()){
   bucket.paid[asp]++;receipts++;const j1=j+1,direction=j1<=12?1:2
   if(asp&&!meaningful)meaningful=j1;if(asp===direction&&!desired&&j1<=18)desired=j1
   if(asp){blank=0}else{blank++;longest=Math.max(longest,blank)}
   const sig=trait+'/'+asp;if(current.has(sig)&&!twice)twice=j1;current.add(sig);retained+=kept
  }
  ret.push(retained);if(meaningful)fw.push(meaningful);else censoredAny++
  if(desired)ft.push(desired);else censoredDesired++
  if(twice)dup.push(twice);dry.push(longest);cost[0]+=pair[0];cost[1]+=pair[1]
 }
 const q=a=>{a.sort((a,b)=>a-b);return {observed:a.length,median:a[Math.ceil(a.length*.5)-1]??null,p95:a[Math.ceil(a.length*.95)-1]??null,max:a.at(-1)??null}}
 return {worlds:count,uniqueInputSeeds:worlds.size,distinctFirstThreeLayouts:layouts.size,uniqueDerivedKeys:keys.size,duplicateDerivedKeys:count-keys.size,distinctSixNaturalOutcomes:patterns.size,identicalWhole24DrawSequences:count-seqs.size,
 shapeSpaceUpperBound:25*24*23*4**3,forges:receipts,keptPer24:q(ret),paid:cost,firstPaidAspect:q(fw),censoredFirstPaidAspect:censoredAny,firstDesiredPaidAspect:q(ft),censoredDesired,firstDuplicateTraitAndAspect:q(dup),longestDryRun:q(dry),reloadAndKeepForks:reload,species}
}
const [mode,dir]=process.argv.slice(2),check=mode==='--check',neg=mode==='--negative';assert(['--full','--check','--negative'].includes(mode)&&dir?.startsWith('/')&&relative(process.cwd(),dir).startsWith('..'),'outside directory')
const fst=rows=>Buffer.from(rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
let rows=[]
if(neg){const real=world(17),bad=structuredClone(real);bad[4][0]=(bad[4][0]+1)%3;assert.deepEqual(bad,real,'natural-outcome-mismatch:wrong-species-mark');process.exit(0)}
if(!check){assert(!existsSync(join(dir,'worlds.jsonl.gz')),'existing evidence');mkdirSync(dir,{recursive:true})}
const read=check?gunzipSync(readFileSync(join(dir,'worlds.jsonl.gz'))).toString().trimEnd().split('\n'):null
for(let i=0;i<T;i++){const r=world(i);if(read)assert.equal(JSON.stringify(r),read[i],'wrong-order-or-outcome:'+i);rows.push(r);if(i&&i%2000===0)console.error('accepted-worlds',i)}
if(read)assert.equal(read.length,T)
const summary={schema:1,meta,total:stats(rows),public:stats(rows.slice(0,9600)),heldout:stats(rows.slice(9600)),rawSha:hash(fst(rows))}
if(!check){writeFileSync(join(dir,'worlds.jsonl.gz'),gzipSync(fst(rows),{level:6}));writeFileSync(join(dir,'summary.json'),JSON.stringify(summary,null,2)+'\n')}else assert.deepEqual(summary,JSON.parse(readFileSync(join(dir,'summary.json'),'utf8')))
console.log(JSON.stringify({check,worlds:T,sha:summary.rawSha,keys:summary.total.uniqueDerivedKeys,censored:summary.total.censoredDesired,forges:summary.total.forges}))

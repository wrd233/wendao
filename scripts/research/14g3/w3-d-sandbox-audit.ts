// Separate consumer of the checked-in HTML. Does not import the W2-E generator or its serializer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {toGrandStageRef, grandStageHpBudget, STAGES_PER_DOMAIN} from '../../../src/data/grandTowerContract'
import {grandIdleStonesPerMin} from '../../../src/data/grandTower'
import {grandEnemy,domainBudget} from '../../../src/engine/domainBudget'
import {MAX_LIFTED_ENHANCE,enhanceMultiplierFor} from '../../../src/engine/natalCraft/growth/training'
import {quoteMultiplier} from './models/multipliers'
import {buildCurveModel,curveGrid} from './models/curve'
import {weaponMultiplier} from './models/weapon'
import {runLifecycle,PROFILES,type Profile} from './models/lifecycle'

const file=resolve('docs/design/14g3/wendao-macro-sandbox.html')
const html=readFileSync(file,'utf8'),data=JSON.parse(html.match(/<script id="model-data" type="application\/json">([^<]+)<\/script>/)![1])
const git=(...a:string[])=>execFileSync('git',a,{encoding:'utf8'}).trim()
const sourceTree=git('rev-parse','HEAD:src')
const fingerprint=createHash('sha256').update(html).digest('hex')
const examples:string[]=[]
let numeric=0,worstRelative=0
function eq(v:number,expected:number,k:string,tol:number){
 assert(Number.isFinite(v)&&Number.isFinite(expected),k+' nonfinite')
 const err=Math.abs(v-expected)/Math.max(1e-14,Math.abs(expected))
 assert(err<=tol,k+' '+v+' != '+expected+' relative '+err)
 numeric++;worstRelative=Math.max(worstRelative,err)
}
function tree(d:any){assert.equal(d.tree,sourceTree,'sourceTree');assert.equal(d.sha,'14891402409462bacffde61cc5507634e59dd128','design pin')}
function baseline(d:any) {
 const csv=readFileSync('docs/design/14g3/evidence/w1-a-curve.csv','utf8').trim().split('\n')
 const cols=csv.shift()!.trim().split(','),width=cols.length
 assert.equal(d.base.length,csv.length);assert.equal(csv.length,800);assert.equal(d.perDomain,STAGES_PER_DOMAIN)
 for(let i=0;i<d.base.length;i++){
  const b=d.base[i],ref=toGrandStageRef(i+1),enemy=grandEnemy(ref),entry=grandEnemy(toGrandStageRef(i+2-ref.slot))
  const row=csv[i].trim().split(',');assert.equal(row.length,width)
  assert.equal(b[0],i+1);assert.equal(b[5],ref.role)
  eq(b[2],enemy.hp,'V13: HP '+(i+1),6e-7);eq(b[3],enemy.attack,'V13: ATK '+(i+1),6e-7)
  eq(b[4],grandIdleStonesPerMin(i+1),'V13: rate/min '+(i+1),6e-7)
  // Explicit input normalization from W1-A contract; independently recompute using live enemy & its *own* domain entry.
  eq(b[1],enemy.hp*grandStageHpBudget(1)/(1.65*entry.hp),'V13: ideal seconds '+(i+1),6e-7)
  eq(b[1],Number(row[cols.indexOf('entryIdealTtk')]),'stored W1-A CSV: ideal seconds',6e-7)
 }
}
function curve(d:any){
 assert.deepEqual(d.parameters.slopes,[...curveGrid.domainSlope]);assert.deepEqual(d.parameters.walls,[...curveGrid.hardWall])
 let caseNo=0
 for(const slope of curveGrid.domainSlope)for(const wall of curveGrid.hardWall){
  const expected=buildCurveModel({domainSlope:slope,hardWall:wall})
  assert.equal(d.curve[caseNo].length,expected.length);assert.equal(d.hp[caseNo].length,expected.length)
  for(let i=0;i<expected.length;i++){
   eq(d.curve[caseNo][i],expected[i].candidateEntrySeconds,'candidate seconds '+caseNo+':'+i,6e-7)
   eq(d.hp[caseNo][i],expected[i].candidateHp,'candidate HP '+caseNo+':'+i,6e-7)
  }caseNo++
 }
}
function heat(d:any){
 const axes=[0,.25,.5,1,2,4,8,16],hs=[.75,1,1.25]
 assert.deepEqual(d.heat.columns,axes.map(String))
 for(let row=1;row<=12;row++) for(let i=0;i<axes.length;i++) for(let k=0;k<hs.length;k++) for(let m=0;m<3;m++){
  const x=axes[i],h=hs[k],p=.12,w=.3
  const val=(a:number)=>m===0?domainBudget(row,p,(w+a)/h,0).spread:quoteMultiplier(m===1?'I':'II',row,{primary:p,weapon:w,optional:[0,a,0,0],condition:0,ehp:0},{halfScale:h}).spread
  eq(d.heat.grids[m][k][row-1][i],val(x+.25)/val(x)-1,'heat relative not percentage points',6e-7)
 }
}
function weapon(d:any){
 assert.equal(d.weapon.base.length,MAX_LIFTED_ENHANCE+1);assert.deepEqual(d.parameters.blend,[0,.25,.5,.65,.85,1])
 for(let lv=0;lv<=MAX_LIFTED_ENHANCE;lv++){
  eq(d.weapon.base[lv],enhanceMultiplierFor(lv),'weapon base '+lv,6e-9)
  d.parameters.blend.forEach((s:number,k:number)=>eq(d.weapon.candidate[k][lv],weaponMultiplier(lv,s),'weapon candidate '+lv+':'+s,6e-9))
 }
}
function pairedRow(d:any,profile:Profile,mode:'v13'|'v15',scale:number,seed=17){
 const rows=d.life.filter((r:any)=>r.profile===profile&&r.mode===mode&&r.smoothScale===scale&&r.seed===seed)
 assert.equal(rows.length,1,'unique pair key');return rows[0]
}
const prohibited=/<(?:script|link|iframe|img|object|audio|video)\b[^>]*\b(?:src|href|data)\s*=\s*["'](?!data:|#)/i
function sourceAndPolicy(d:any){
 tree(d);assert(!prohibited.test(html),'external resource');assert(html.includes("connect-src 'none'"))
 assert(!/<script\b[^>]*\bsrc=/i.test(html),'external JS');assert(html.includes('不证明自然胜率')&&html.includes('理想入口秒数'))
}
function lifecycle(d:any){
 assert.deepEqual(d.profiles,PROFILES);assert.deepEqual(d.lifeScales,[0,.5,1,1.5]);assert.equal(d.life.length,15)
 for(const p of Object.keys(PROFILES) as Profile[]){
  for(const [m,scale] of [['v13',0],...d.lifeScales.map((a:number)=>['v15',a])] as ['v13'|'v15',number][]){
   const actual=pairedRow(d,p,m,scale),gold=runLifecycle(p,m,17,scale)
   // Full model output, not just a copy of the W2-D cached JSON. An edited stale cache must be detectable.
   assert.deepEqual(actual,gold,'fresh lifecycle '+p+' / '+m+' / '+scale)
   if(m==='v15'&&scale===0){const base=pairedRow(d,p,'v13',0);assert.deepEqual(base.lives,actual.lives);assert.deepEqual(base.terminal,actual.terminal)}
  }
 }
 const fails=JSON.parse(readFileSync('docs/design/14g3/data/w2-d-lifecycle.json','utf8')).failures
 for(const r of d.failurePreview){const e=fails[r.id];assert.equal(r.reason,e.terminal.reason);assert.equal(r.fullStarsDay,null)}
 assert.equal(d.failurePreview.length,4)
}
function negatives(d:any){
 const each=(label:string,f:()=>unknown)=>{assert.throws(f,label+' was not rejected');examples.push(label)}
 const shallow={...d,tree:'not-the-source-tree'};each('wrong source tree',()=>tree(shallow))
 const b=d.base.map((r:any[])=>r.slice());b[98][4]=d.base[99][4];each('F99 used F100 income',()=>baseline({...d,base:b}))
 const swapped=[...d.curve];[swapped[0],swapped[8]]=[swapped[8],swapped[0]];each('slope/wall grid index permuted',()=>curve({...d,curve:swapped}))
 const fake=JSON.parse(JSON.stringify(d.heat));fake.grids[0][0][0][0]*=100;each('heat percent mistaken for fraction',()=>heat({...d,heat:fake}))
 const w={...d.weapon,base:[...d.weapon.base]};w.base[200]=NaN;each('nonfinite weapon 200',()=>weapon({...d,weapon:w}))
 const rr=structuredClone(d.life);rr[0].lives[0].elapsedDays+=1;each('stale dates despite matching src tree',()=>assert.deepEqual(pairedRow({...d,life:rr},'low','v13',0),runLifecycle('low','v13',17,0)))
 each('wrong seed pair',()=>pairedRow(d,'regular','v15',1,42))
}
async function ui(){
 const req=createRequire(resolve('package.json')),{chromium}=req('playwright')
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--disable-gpu','--no-zygote','--disable-background-networking','--disable-dev-shm-usage']})
 const reports=[]
 try{
 for(const width of [1280,390]){
  const touch=width===390
  const ctx=await browser.newContext({viewport:{width,height:touch?844:800},isMobile:touch,hasTouch:touch,deviceScaleFactor:1,offline:true})
  const page=await ctx.newPage(),all:string[]=[],errors:string[]=[]
  await page.addInitScript(()=>{(window as any).__labEvents={trustedKey:0,trustedTouch:0};for(const [e,k] of [['keydown','trustedKey'],['touchstart','trustedTouch']])addEventListener(e,x=>{if(x.isTrusted)(window as any).__labEvents[k]++},true)})
  page.on('request',(r:any)=>all.push(r.url()));page.on('pageerror',(e:Error)=>errors.push(e.message))
  await page.goto(pathToFileURL(file).href,{waitUntil:'load'});await page.waitForSelector('html[data-ready="1"]')
  const state=()=>page.evaluate(()=>JSON.stringify(Array.from(document.querySelectorAll<HTMLInputElement>('input,select')).map(e=>[e.id,e.value])))
  const start=await state()
  const invalid=()=>page.evaluate(()=>/NaN|Infinity|undefined/.test(document.querySelector('main')!.innerText)||
    Array.from(document.querySelectorAll('svg [points],svg [d]')).some(e=>/NaN|Infinity|undefined/.test((e.getAttribute('d')??'')+(e.getAttribute('points')??''))))
  let transitions=0
  for(const id of ['slope','wall','stage','intensity','therm-domain','blend','level','mirror']){
   const q=page.locator('#'+id);await q.focus()
   for(const [key,attr] of [['End','max'],['Home','min']]){
    await page.keyboard.press(key);assert.equal(await q.inputValue(),await q.getAttribute(attr),id+' '+key);assert(!await invalid(),id+' invalid');transitions++
   }
  }
  for(const scope of ['0','-1',...Array.from({length:16},(_,i)=>String(i+1))]){
   await page.selectOption('#scope',scope)
   for(const key of ['End','Home']){
    await page.locator('#stage').focus();await page.keyboard.press(key)
    const stage=Number(await page.locator('#stage').inputValue())
    assert((await page.locator('#stage-v').textContent()).includes('（'+stage+'）'));assert(!await invalid(),'scope '+scope)
    transitions++
   }
  }
  for(const mode of ['0','1','2']){await page.selectOption('#arch',mode);assert.equal(await page.locator('#hot-rows tr').count(),12);assert.equal(await page.locator('#hot-rows td').count(),96);transitions++}
  for(const profile of ['low','regular','specialist'])for(let n=0;n<4;n++){
   await page.selectOption('#profile',profile);await page.locator('#mirror').fill(String(n));const gold=pairedRow(data,profile as Profile,'v15',data.lifeScales[n])
   const text=await page.locator('#life-status').textContent();assert(text.includes(gold.terminal.reason));assert.equal(await page.locator('#life-table tr').count(),gold.lives.length);assert(!await invalid(),'life');transitions++
  }
  await page.locator('#negative-life summary').click();assert.equal(await page.locator('#fail-table tr').count(),4)
  assert.equal(await page.locator('#fail-table tr td:last-child').allTextContents().then((x:string[])=>x.filter(s=>s==='—').length),4)
  if(touch){
    await page.locator('#curve-chart').scrollIntoViewIfNeeded();const before=await page.locator('#stage').inputValue()
    const bb=await page.locator('#curve-chart').boundingBox()
    await page.locator('#curve-chart').tap({position:{x:Math.round(bb.width*.73),y:Math.round(bb.height*.5)}})
    assert.notEqual(await page.locator('#stage').inputValue(),before,'touch stage pick')
    await page.locator('#reset').tap()
  }else{await page.locator('#reset').focus();await page.keyboard.press('Enter')}
  assert.equal(await state(),start,'reset all controls to initial state')
  assert(!await invalid(),'reset nonfinite');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  const events=await page.evaluate(()=>(window as any).__labEvents)
  assert(events.trustedKey>=52);if(touch)assert(events.trustedTouch>=2)
  const http=all.filter(u=>/^https?:/i.test(u)).length;assert.equal(http,0);assert.equal(errors.length,0)
  reports.push({width,height:touch?844:800,touchEmulation:touch,transitions,observedUrls:all.length,http,pageErrors:errors.length,trustedKeys:events.trustedKey,trustedTouch:events.trustedTouch,reset:'all 11 controls match initial values',nullExamples:4})
  await ctx.close()
 }
 return {browser:await browser.version(),reports}
 }finally{await browser.close()}
}
if(process.argv[2]==='--browser'){
 console.log(JSON.stringify({sha256:fingerprint,...await ui()},null,2))
}else{
 sourceAndPolicy(data);baseline(data);curve(data);heat(data);weapon(data);lifecycle(data)
 const positiveChecks=numeric,positiveWorst=worstRelative
 negatives(data)
 console.log(JSON.stringify({sourceTree,sha256:fingerprint,positiveNumericComparisons:positiveChecks,largestRelativeDrawingRoundingError:positiveWorst,
 axes:{stageRows:data.base.length,pairedCurveScenarios:data.curve.length,heatCells:3*3*12*8,weaponNumericComparisons:(MAX_LIFTED_ENHANCE+1)*7,fullLifeOutputs:15,firstFiveLives:75,failedLifeDisplays:4},
 rejected:examples,acceptance:'model-to-export/consumer contract, not real combat, migration, retention or a third-party user test'},null,2))
}

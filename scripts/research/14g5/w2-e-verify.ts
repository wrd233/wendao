// Browser verification reads (never writes) the checked-in single file. Prints JSON.
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { Script } from 'node:vm'
import { ARENA_HZ } from '../../../src/engine/towerInk'
const root='docs/design/14g5/',htmlFile=resolve(root+'wendao-combat-archetypes-sandbox.html')
const raw=(n:string)=>readFileSync(root+n,'utf8'),json=(n:string)=>JSON.parse(raw(n))
const read=requireFromRoot(),{chromium}=read('playwright')
function requireFromRoot(){return createRequire(resolve('package.json'))}
const sha=(data:string)=>createHash('sha256').update(data).digest('hex')
const source=readFileSync(htmlFile,'utf8')
const scripts=[...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
assert.equal(scripts.length,2);assert(scripts[0][1].includes('application/json'))
const d=JSON.parse(scripts[0][2]);new Script(scripts[1][2]);assert.equal(d.lab.hz,ARENA_HZ)
for(const [f,digest] of d.sources)assert.equal(sha(raw(f)),digest,f)
const real=json('w1-d-summary.json'),w1=json('data/w1-a-guardians.json'),w2=json('data/w2-a-guardian-kits.json'),kb=json('w2-b-kits.json'),dc=json('data/w3-b-cards.json')
const upstreamRuns=raw('w1-d-battles.csv').trim().split('\n');const fields=upstreamRuns.shift()!.split(',')
const iKeys=['scene','kit','stance','gu','ap','seed','result','ticks','firstArt','firstGuard','targets'].map(k=>fields.indexOf(k))
for(const [i,r] of upstreamRuns.entries()){const cells=r.split(',');const values=iKeys.map((ix,j)=>[3,4,5,7,8,9,10].includes(j)?Number(cells[ix]):cells[ix]);assert.deepEqual(d.lab.runs[i],values)}
assert.equal(d.lab.runs.length,upstreamRuns.length);assert.deepEqual(d.kits,kb.kits);assert.deepEqual(d.cards,dc.cards)
for(const h of d.heroes){assert.deepEqual(h.candidate,w2.heroes.find((v:any)=>v.id===h.id));assert.deepEqual(h.nodes,w1.heroes.find((v:any)=>v.id===h.id).nodes)}
const profiles=[{name:'desktop',width:1280,height:800,touch:false},{name:'touch',width:390,height:844,touch:true}]
async function verify(){
 const browser=await chromium.launch({executablePath:process.env.WENDAO_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--use-gl=disabled']})
 const reports=[]
 try{for(const profile of profiles){
  const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:profile.touch,isMobile:profile.touch,deviceScaleFactor:1,offline:true})
  const req:string[]=[],err:string[]=[],p=await context.newPage()
  // Reject all potential off-site requests even if network policy changes.
  await context.route(/^https?:\/\//,async route=>{req.push(route.request().url());await route.abort()})
  p.on('request',r=>{if(/^https?:/.test(r.url()))req.push(r.url())});p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='error')err.push(m.text())})
  const shot=async(tag:string)=>{if(process.env.WENDAO_QA_SHOTS)await p.screenshot({path:resolve(process.env.WENDAO_QA_SHOTS,profile.name+'-'+tag+'.png'),fullPage:false})}
  await p.goto(pathToFileURL(htmlFile).href);await shot('atlas');assert(p.url().startsWith('file:'))
  let actions=0,cellChecks=0,nodeChecks=0,narrowChecks=0,zeroPools=0;const go=async(sel:string)=>{const loc=p.locator(sel).first();profile.touch?await loc.tap():await loc.click();actions++}
  const widthCheck=async()=>{const size=await p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]);assert(size[0]<=size[1]+1,JSON.stringify({profile,size}));narrowChecks++}
  const dataList=async(sel:string,att:string)=>p.locator(sel).evaluateAll((nodes,att)=>nodes.map(b=>b.getAttribute(att)),att)
  assert.equal(await p.locator('[data-hero]').count(),15);await widthCheck()
  for(const h of w2.heroes){
   await go('[data-hero="'+h.id+'"]');const old=w1.heroes.find(x=>x.id===h.id)
   for(const n of h.nodes){
    const el=p.locator('[data-node="'+n.key+'"]'),str=await el.textContent(),v=old.nodes.find(v=>v.key===n.key)
    for(const want of [v.claim,v.actual,n.trigger,n.effect,n.cap,n.counter,n.metric]){if(typeof want==='string')assert(str.includes(want),h.id+'/'+n.key+':'+want)}
    nodeChecks++
   }
  }
  for(const [select,field] of [['f-faction','faction'],['f-role','role'],['f-primitive','primitive']]){
   const opts=(await p.locator('#'+select+' option').evaluateAll(xs=>xs.map(x=>x.value))).filter(Boolean)
   for(const key of opts){await p.selectOption('#'+select,key);actions++
    const expected=d.heroes.filter(h=>field==='primitive'?[].concat(h.candidate[field]).includes(key):h[field]===key).map(h=>h.id)
    assert.deepEqual(await dataList('[data-hero]','data-hero'),expected)}
   await go('#hero-clear')
  }
  // Known disjoint pair generated from actual catalogue rather than presuming a hero is absent.
  const f=w1.heroes[0].faction,missing=Object.keys(d.roles).find(r=>!w1.heroes.some(x=>x.faction===f&&x.role===r))
  if(missing){await p.selectOption('#f-faction',f);await p.selectOption('#f-role',missing);assert.equal(await p.locator('[data-hero]').count(),0);assert((await p.locator('#hero-detail').innerText()).includes('没有匹配'));await go('#hero-clear')}
  if(!profile.touch){await p.focus('#tab-heroes');await p.keyboard.press('ArrowRight');assert.equal(await p.locator('#tab-lab').getAttribute('aria-selected'),'true');actions++}
  else await go('#tab-lab')
  await widthCheck()
  const checkHeat=async(pool:any[])=>{
   for(const k of real.kits)for(const sc of real.scenes){
    const rows=pool.filter(r=>r[0]===sc.id&&r[1]===k[0]),wins=rows.filter(r=>r[6]==='win').length
    assert.equal(await p.locator('[data-lab="'+k[0]+':'+sc.id+'"]').textContent(),rows.length?wins+'/'+rows.length:'无样本');cellChecks++
   }
  }
  await checkHeat(d.lab.runs);await shot('evidence')
  const poor=real.heat.filter(c=>c.loss+c.timeouts>0).sort((a,b)=>b.loss+b.timeouts-a.loss-a.timeouts)[0]
  await go('[data-lab="'+poor.kit+':'+poor.scene+'"]');assert.equal(await p.locator('#lab-detail [data-run]').count(),poor.n)
  for(const [select,keys,idx] of [['f-stance',['A','B'],2],['f-level',real.packages.map(v=>v.join('/')),-1],['f-result',['win','lose','timeout'],6],['f-seed',['17','42'],5]] as any[]){
   for(const key of keys){await p.selectOption('#'+select,key);actions++;const pool=d.lab.runs.filter(r=>(idx===-1?r[3]+'/'+r[4]:String(r[idx]))===key);if(!pool.length)zeroPools++;await checkHeat(pool)}
   await p.selectOption('#'+select,'')
  }
  await go('#p-lab details:first-of-type summary');const flips=await p.locator('#lab-flips').innerText();for(const f of real.flips)for(const c of f.contrasts)assert(flips.includes(c.key));assert(flips.includes('F293'))
  await go('#p-lab details:nth-of-type(2) summary');assert((await p.locator('#lab-budget').innerText()).includes('3540'))
  await go('#tab-kits');await widthCheck();await shot('kits')
  for(const k of kb.kits){
   for(const q of kb.questions){
    const el='[data-kq="'+k.id+':'+q.id+'"]';await go(el);const txt=await p.locator('#kit-detail').innerText();assert(txt.includes(k.ratings[q.id].why));assert(txt.includes(k.minimum));assert(txt.includes(k.weakness));assert.equal(await p.inputValue('#k-kit'),k.id);assert.equal(await p.inputValue('#k-q'),q.id);cellChecks++
   }
  }
  await p.selectOption('#k-kit',kb.kits[0].id);await p.selectOption('#k-q',kb.questions[0].id);actions+=2;assert.equal(await p.locator('[data-kq][aria-pressed=true]').getAttribute('data-kq'),kb.kits[0].id+':'+kb.questions[0].id)
  await go('#p-kits details summary');assert.equal(await p.locator('#kit-tracks tbody tr').count(),15)
  await go('#tab-cards');await widthCheck();await shot('cards')
  for(const c of dc.cards){await go('[data-vote="'+c.id+':A"]');await go('[data-vote="'+c.id+':B"]');assert((await p.inputValue('#card-export')).includes(c.question+'：B'));assert((await p.locator('[data-card="'+c.id+'"]').textContent()).includes(c.recommendation))}
  await go('[data-vote="'+dc.cards[0].id+':待定"]');assert((await p.inputValue('#card-export')).includes(dc.cards[0].question+'：待定'))
  await go('#cards-reset');assert.equal(await p.locator('[data-vote][aria-pressed=true]').count(),0);await widthCheck()
  assert.deepEqual(req,[]);assert.deepEqual(err,[]);reports.push({profile:profile.name,viewport:[profile.width,profile.height],hasTouch:profile.touch,gestures:actions,heroNodeComparisons:nodeChecks,matrixCellComparisons:cellChecks,zeroSampleFilters:zeroPools,viewportChecks:narrowChecks,externalRequests:req.length,pageErrors:err.length})
  await context.close()
 }}finally{await browser.close()}
 return {schema:'14g5/w2-e-qa/1',sha256:sha(source),bytes:Buffer.byteLength(source),chromium:browser.version(),inlineScriptsChecked:1,base:d.base,sources:d.sources.length,rawRows:upstreamRuns.length,profiles:reports}
}
verify().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1})

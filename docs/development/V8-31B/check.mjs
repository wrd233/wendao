import {setup,reward} from './rewards.mjs'
import {preview} from 'vite'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright')
const [dir,phase,...filter]=process.argv.slice(2)
const after=phase==='after'
const out=resolve(import.meta.dirname,phase)
fs.mkdirSync(out,{recursive:true})
const bundle=await build({stdin:{resolveDir:resolve('src'),contents:`
export {createInitialState} from './engine/saveEngine'
export {blank,identity,sealPage} from './engine/marketDao/archive'
export {play,replay} from './engine/marketDao/pokerArchive'
export {settlement} from './engine/marketDao/worldRules'
export {TOWERS} from './data/caveDao/defenseData'
export {seededRandom} from './utils/random'
`},bundle:true,platform:'node',format:'esm',write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}})
const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dir)},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch()
const errors=[]
async function run(phone,name){
 const id=(phone?'phone':'desktop')+'-'+name
 const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:800},hasTouch:phone,isMobile:phone,serviceWorkers:'block',reducedMotion:'reduce'})
 const p=await ctx.newPage()
 p.setDefaultTimeout(5000)
 p.on('console',m=>{if(m.type()==='error')errors.push([id,m.text()])})
 p.on('pageerror',e=>errors.push([id,e.message]))
 p.on('response',r=>{if(r.status()>=400)errors.push([id,r.status(),r.url()])})
 const at=s=>p.locator(s).first()
 const click=s=>at(s)[phone?'tap':'click']()
 const wait=ms=>p.waitForTimeout(ms)
 const shot=async (suffix='')=>{await wait(450);await p.screenshot({path:out+'/'+id+suffix+'.jpg',quality:83})}
 const unobstructed=async selectors=>{
  const tip=await at('.sd-spot-tip').boundingBox()
  assert(tip)
  for(const selector of selectors){
   const r=await at(selector).boundingBox()
   const area=Math.max(0,Math.min(tip.x+tip.width,r.x+r.width)-Math.max(tip.x,r.x))*Math.max(0,Math.min(tip.y+tip.height,r.y+r.height)-Math.max(tip.y,r.y))
   console.log(id,selector,'overlap',area)
   if(after)assert.equal(area,0)
  }
 }
 const enter=async scene=>{
  const direct='[data-hub-entry='+scene+']:visible,[data-hub-entry=dock-'+scene+']:visible'
  if(await at(direct).count())await click(direct)
  else{await click('[data-hub-entry=gates]');await click('[data-route='+scene+']')}
 }
 try{
 const fresh=['meridian','guide','win','stance','drag'].includes(name)
 const s=fresh?api.createInitialState(1798471800000,api.seededRandom(8)):JSON.parse(fs.readFileSync('docs/development/V8-28C/fixtures/lessonUsed.json'))
 if(fresh){
  s.mainQuest={meditate:'claimed',first_meridian:'claimed'}
  s.unlockedMeridians=['dantian','qi_1']
  s.unlockedSystems=['meridian','combat']
  if(name==='stance'){s.bestTowerWave=s.towerPeakWave=s.towerRewardWave=1}
  if(name==='win'){s.bestTowerWave=s.towerPeakWave=s.towerRewardWave=4;s.realmIndex=1;s.qi=9000}
 }else{
  s.realmIndex=({early:1,foundation:2,cave:2,oldCave:2,oldMarket:3,linked:2,defend:2,market:3})[name]??4
  s.unlockedSystems=['meridian','combat','gear','cave','market','codex','alchemy','arena'].slice(0,[0,3,4,6,8][s.realmIndex])
  s.timeDew=1234;s.spiritStones=36000;s.qi=s.realmIndex===4?47387123:100
  if(['linked','defend'].includes(name)){s.caveGrid[0][0].buildingId='spirit_spring';s.caveGrid[0][1].buildingId='herb_plot'}
 }
 const extra=setup(name,s,api)
 if(name==='oldMarket'||name==='oldCave'){
  s.idleClock={seed:790,farms:0,furnace:0,sweepRuns:0,drops:0,bountySec:0,dropSec:0}
  const owner=api.identity(s,null)
  if(name==='oldMarket')extra['wendao:market-book:v1']=api.sealPage({...api.blank(owner),revision:2,nights:1,marks:1})
  else{
   const page={version:1,owner:[owner.life,owner.start,owner.era,790,2166136261].join(':'),marks:0,wins:0,attempts:1,act:0,bestWave:0,score:0,bestSize:5,layout:[]}
   // Same companion-book checksum as caveDao/archive.
   let check=2166136261
   for(const c of JSON.stringify(page))check=Math.imul(check^c.charCodeAt(0),16777619)
   extra['wendao:cave-book:v1']=JSON.stringify({...page,check:check>>>0})
  }
 }
 s.sceneIntrosSeen=s.unlockedSystems
 await p.clock.setFixedTime(s.lastSavedAt)
 await p.addInitScript(data=>{for(const [k,v] of Object.entries(data))localStorage.setItem(k,v)},{...extra,wendao_changsheng_save_v1:JSON.stringify(s)})
 await p.goto('http://127.0.0.1:'+server.httpServer.address().port)
 await at('.hub-mountain').waitFor();await wait(1000)
 if(name==='meridian'){
  if(after)await click('[data-hub-entry=meridian]')
  else await enter('meridian')
  await at('main[data-system=meridian]').waitFor();await shot()
 }else if(name==='foundation'){
  await enter('gear')
  await at('.zz').waitFor()
  await shot()
  if(after){
   await click('[data-quick-sword]')
   await at('.sd-desk').waitFor()
   await shot('-practice')
  }
 }else if(name==='oldMarket'||name==='oldCave'){
  await enter(name==='oldMarket'?'market':'cave')
  const button=name==='oldMarket'?'.hall-ferry':'[data-cave-entry]'
  await at(button).waitFor();await shot()
  await click(button)
  await at(name==='oldMarket'?'[data-appraisal]':'[data-campaign]').waitFor()
 }else if(['war','defend','purse','siege'].includes(name))await reward({p,at,click,shot,wait,enter,name,phone,api,after,s})
 else if(name==='stance'){
  await click('[data-hub-entry=quest]');await wait(900)
  await at('[data-tower=options]').press('Enter');await at('.vt-stances').waitFor();await shot()
  await unobstructed(['.vt-stances','.vt-awaken'])
 }else if(name==='drag'){
  await enter('combat');await click('[data-guide=tower-enter]')
  const canvas=at('[data-ink=canvas]')
  await canvas.waitFor();await wait(500)
  const mode=at('[data-ink=mode]')
  if(await mode.getAttribute('aria-pressed')!=='true')await click('[data-ink=mode]')
  await wait(300)
  const box=await canvas.boundingBox()
  const x=Math.floor(box.x+box.width/2),y=Math.floor(box.y+box.height*.44)
  await shot('-auto');assert.equal(await mode.getAttribute('aria-pressed'),'true')
  if(phone){
   const cdp=await ctx.newCDPSession(p)
   const touch=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+dx,y}]})
   await touch('touchStart',0)
   for(let i=1;i<=6;i++){await touch('touchMove',i*10);await wait(30)}
   await shot()
   await touch('touchEnd',0)
  }else{
   await p.mouse.click(x,y)
   await p.keyboard.down('KeyD');await shot();await p.keyboard.up('KeyD')
  }
  console.log(id,'auto after input',await mode.getAttribute('aria-pressed'))
  assert.equal(await mode.getAttribute('aria-pressed'),phone&&!after?'true':'false')
  assert.equal(await p.evaluate(()=>scrollY),0)
 }else if(name==='guide'){
  await shot('-hub')
  assert.equal(await at('[data-hub-entry=meridian]').isVisible(),after)
  await click('[data-hub-entry=quest]');await wait(800);await shot()
 }else if(name==='win'||name==='tower'){
  await enter('combat');await at('.vt-gate').waitFor()
  if(name==='tower'){
   await click('[data-tower=options]');await click('[data-tower=prepare]');await at('[data-kit-relic]').waitFor();await shot()
   assert.equal(await p.locator('[data-kit-relic]').count(),3)
   if(after)assert.match(await p.locator('body').innerText(),/随身法宝 · 3 件（已佩 1）/)
  }else{
   await click('[data-guide=tower-enter]');await at('[data-outcome=win]').waitFor({timeout:150000});await shot()
   await unobstructed(['.tf-kicker','.tf-result h3'])
   if(after)assert.equal(await at('.trial-gains summary').innerText(),'灵石与物品明细')
  }
 }else if(['early','gear'].includes(name)){
  if(name==='gear'){
   await shot('-hub')
   const hud=await at('.hub-resources').boundingBox()
   console.log(id,'hud',hud)
   if(after){
    assert(hud.height<=45)
    const dock=at('[data-hub-entry=dock-combat]')
    await dock.waitFor()
    const lines=await dock.evaluate(n=>{
     const range=document.createRange()
     const label=[...n.childNodes].find(k=>k.textContent==='锁妖塔')
     range.selectNodeContents(label)
     return range.getClientRects().length
    })
    assert.equal(lines,1)
   }
  }
  await enter('gear');await at('.zz').waitFor();await shot()
  if(name==='early'&&after)assert.equal(await p.locator('[data-relic-tab]').count(),2)
  if(name==='gear'){
   await click('[data-relic-tab=立契]');await shot('-bind')
   if(after){
    for(const t of ['立契','雷痕','自由炼器','温养','归鞘','器传']){
     const tab='[data-relic-tab="'+t+'"]'
     await click(tab)
     assert.equal(await at('.zz').getAttribute('data-page'),t)
     assert.equal(await at('[data-relic-tab][aria-pressed=true]').innerText(),t)
    }
    assert.equal(await at('.zz nav').evaluate(n=>n.scrollWidth-n.clientWidth),0)
    assert.match(await at('.zz footer').innerText(),/青竹剑/)
   }
   await click('.zz .blade');await shot('-book')
   if(after)assert.equal(await at('.zz section').evaluate(n=>n.scrollTop),0)
   if(after){await click('[data-quick-sword]');await at('.sd-desk').waitFor();await shot('-sword')}
  }
 }else if(name==='cave'||name==='linked'){
  await enter('cave');await at('.cave-tools').waitFor();await shot()
  assert.equal(await at('[data-cave-entry]').isVisible(),!after||name==='linked')
 }else{
  await enter('market');await at('.hall-stops').waitFor();await shot()
  assert.equal(await at('.hall-ferry').isVisible(),!after||name==='night')
  if(name==='night'){await click('.hall-ferry');await at('.ad-hammer').waitFor();await click('.ad-skip');await click('.ad-row .ad-gilded');await click('[data-good]');await shot('-hammer')
   if(after)assert(await at('.ad-hammer').evaluate(n=>[...n.children].every(e=>e.clientHeight<=parseFloat(getComputedStyle(e).lineHeight)+1&&e.scrollWidth<=n.clientWidth)))
  }
 }
 console.log(id,(await p.locator('body').innerText()).slice(0,150).replaceAll('\n',' '))
 }catch(e){errors.push([id,e.message.slice(0,350)]);console.log(id,'FAIL',errors.at(-1),(await p.locator('body').innerText()).slice(0,200))}
 finally{await ctx.close()}
}
try{
 for(const name of (filter.length?filter:['meridian','foundation','oldMarket','oldCave','war','siege','purse','defend','guide','stance','drag','early','gear','cave','linked','market','night','tower','win']))await Promise.all([true,false].map(phone=>run(phone,name)))
 console.log(browser.version(),errors);assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}

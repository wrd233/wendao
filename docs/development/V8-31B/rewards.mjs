import assert from 'node:assert/strict'
import {fixture} from '../V8-15B/browser-profile.mjs'
import {routes,seed} from '../V8-19A/browser-routes.mjs'
const key='wendao:market-book:v1'
export function setup(name,s,api){
 if(['war','siege'].includes(name))Object.assign(s,fixture(api.createInitialState(1798471800000,api.seededRandom(8)),'war'))
 if(name==='siege'){
  s.sect.controlledVeins=['jade_spring']
  s.sectInvasion={veinId:'jade_spring',serial:1}
  s.sectRts.firstClearedVeins=['jade_spring']
 }
 if(name!=='purse')return {}
 // Resume the published V8-19A route one hammer before victory.
 s.idleClock={seed,farms:0,furnace:0,sweepRuns:0,drops:0,bountySec:0,dropSec:0}
 const owner=api.identity(s,null),book=api.blank(owner),{moves,plan}=routes[0]
 book.nights=1
 book.night={edition:'spirit',difficulty:1,school:plan,unlocked:[],moves:[],reward:{stones:0,marks:0,curios:[],capped:false,uncertain:false}}
 let run=api.replay(book)
 for(const move of moves.slice(0,-1)){
  const next=api.play(book,run,move)
  assert(next)
  const gift=api.settlement(s,book,run.treasures,next,plan)
  if(gift){
   s.spiritStones+=gift.stones
   book.night.reward.stones+=gift.stones
   if(gift.curio){s.ownedCurios.push(gift.curio);book.night.reward.curios.push(gift.curio)}
  }
  run=next
  book.revision++
 }
 assert.equal(api.replay(book).phase,'play')
 return {[key]:api.sealPage(book),'wendao:market-lesson:v2':JSON.stringify(owner)}
}
export async function reward({p,at,click,shot,wait,enter,name,phone,api,after,s}){
 if(name==='purse'){
  await enter('market');await click('.hall-ferry')
  for(const id of routes[0].moves.at(-1).ids)await click('[data-good="'+id+'"]')
  await click('[data-hammer]')
  await at('[data-appraisal][data-phase=won]').waitFor({timeout:15000});await wait(2300)
  await shot()
  const [wallet,book]=await p.evaluate(k=>[JSON.parse(localStorage.wendao_changsheng_save_v1),JSON.parse(localStorage.getItem(k))],key)
  console.log(name,wallet.spiritStones-s.spiritStones,book.night.reward)
  assert.equal(wallet.spiritStones-s.spiritStones,after?360:30)
  assert.equal(book.paid[12].wins,1)
 }else if(name==='defend'){
  await enter('cave');await click('[data-cave-entry]')
  await click('[data-campaign] [data-stage="1"]');await click('[data-action=start-stage]')
  await click('[data-action=speed]')
  const kinds=['camp','sword','cannon','rune']
  const orders=kinds.map((_,i)=>[i,1])
  for(const n of [2,1,3,0])for(const level of [2,3,4])orders.push([n,level])
  const start=Date.now()
  while(Date.now()-start<150000){
   const g=await at('[data-formation]').evaluate(e=>({...e.dataset}))
   if(g.phase!=='playing')break
   if(await at('[data-action=early]:enabled').isVisible())await click('[data-action=early]:enabled')
   const [i,rank]=orders[0]||[]
   if(rank&&+g.qi>=api.TOWERS[kinds[i]][rank-1].cost){
    await click('[data-pad="'+i+'"]')
    await click(rank===1?'[data-build='+kinds[i]+']':rank===4?'[data-branch="0"]':'[data-action=upgrade]')
    orders.shift()
   }else await wait(170)
  }
  const result=at('[data-result]')
  await result.waitFor()
  await click("[data-avg=skip]");await at("[data-avg=stage]").waitFor({state:"detached"})
  await shot()
  const qi=Number(await result.getAttribute('data-qi'))
  console.log(name,qi)
  assert.equal(qi,after?658905:36000)
 }else{
  await enter('sect')
  await click('[data-guide=sect-node-jade_spring]')
  await click('[data-muster-commander="1"]');await wait(400)
  await shot('-preview')
  if(name==='siege'){
   await click('[data-muster-roster]');await shot('-roster');await click('.muster-details header button')
  }
  await click(name==='siege'?'[data-guide=sect-defense]':'[data-guide=sect-vein-jade_spring]')
  await at('.rts-point').waitFor()
  const pause=()=>click('.rts-pause')
  await pause()
  const cdp=await p.context().newCDPSession(p)
  const touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]})
  async function swipe(...ids){
   const path=await Promise.all(ids.map(id=>at('[data-node-id="'+id+'"]').evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})))
   if(phone)await touch('touchStart',path[0])
   else{await p.mouse.move(path[0].x,path[0].y);await p.mouse.down()}
   for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    if(phone)for(let n=1;n<=7;n++)await touch('touchMove',{x:a.x+(b.x-a.x)*n/7,y:a.y+(b.y-a.y)*n/7})
    else await p.mouse.move(b.x,b.y,{steps:7})
   }
   if(phone)await touch('touchEnd');else await p.mouse.up()
  }
  const until=t=>p.waitForFunction(t=>+document.querySelector('.rts-sandbox')?.dataset.battleTime>=t,t,{timeout:25000})
  await swipe('home','west');await pause();await until(2.52);await pause()
  await click('[data-ratio="1"]');await swipe('home','west','enemy')
  await click('.rts-pace');await pause()
  await click('button[data-slot=major][data-ready=true]')
  await until(9.65);await pause();await swipe('home','west','ford');await pause()
  await until(16.2)
  if(await at('[data-node-id="05"][data-owner=enemy]').count()){
   await pause();await swipe('enemy','05');await pause()
  }
  await at('.rts-result').waitFor({timeout:26000});await shot()
  console.log('result',await at('.rts-result').innerText())
  assert.match(await at('.rts-result').innerText(),name==='siege'?(after?/灵石 \+2,?800/:/灵石 \+1,?400/):after?/灵石 \+1,?200/:/灵石 \+400/)
 }
}

import assert from 'node:assert/strict'
import {guided} from './guides.mjs'

export async function rotate(t,selector,deg,selected){
  const el=t.by(selector)
  await t.show(el)
  await el.scrollIntoViewIfNeeded()
  await t.wait(450)
  const {x,y,width:w,height:h}=await el.boundingBox()
  const bearing=await el.evaluate(node=>{
    const rect=node.getBoundingClientRect(), cx=rect.x+rect.width/2,cy=rect.y+rect.height/2
    for(const radius of [.32,.34,.28,.36])for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      const hit=document.elementFromPoint(cx+Math.cos(a)*rect.width*radius,cy+Math.sin(a)*rect.height*radius)
      if(node.contains(hit)&&!hit.closest('button'))return [radius,a]
    }
    throw Error('没有可握住的环')
  })
  const [r,begin]=bearing
  const trail=el.evaluate(node=>new Promise(ok=>{
    const events=[]
    const listen=e=>{
      const raw=e.target
      events.push([e.type,e.pointerType,raw.getAttribute('class'),e.clientX,e.clientY,node.dataset.turning||'-'])
    }
    const keys=['pointerdown','gotpointercapture','lostpointercapture','pointerup','pointercancel']
    keys.forEach(type=>node.addEventListener(type,listen,{capture:true,passive:true}))
    setTimeout(()=>{keys.forEach(type=>node.removeEventListener(type,listen,true));ok(events)},1510)
  }))
  const cdp=t.touch?await t.page.context().newCDPSession(t.page):null
  const frames=t.page.evaluate(()=>new Promise(ok=>{
    const dt=[];let t0
    const start=performance.now()
    function sample(now){
      if(t0&&now>t0)dt.push(now-t0)
      t0=now
      if(now<start+1510)return requestAnimationFrame(sample)
      dt.sort((a,b)=>a-b)
      ok({samples:dt.length,p95:+dt[Math.floor(dt.length*.95)].toFixed(1),max:+dt.at(-1).toFixed(1)})
    }
    requestAnimationFrame(sample)
  }))
  for(let i=0;i<=20;i++){
    const a=begin+i*deg*Math.PI/3600
    const point={x:x+w/2+Math.cos(a)*w*r,y:y+h/2+Math.sin(a)*h*r}
    if(t.touch)await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[point]})
    else {await t.page.mouse.move(point.x,point.y); if(!i)await t.page.mouse.down()}
    await t.wait(12)
  }
  const turning=await el.getAttribute('data-turning')
  if(t.touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}
  else await t.page.mouse.up()
  const data=await frames
  const events=await trail
  const ok=turning==='true' && await t.by(selected).isVisible()
  t.run.turns??=[]
  t.run.turns.push({selector,deg,turning,ok,events,selected,...data})
  if(!ok && t.phase!=='final'){
    t.note(false,'旋盘未就位',[selector,selected,events])
    await t.shot('gesture-'+selector.slice(1))
    if(selector==='.armillary-dial')await t.action('[data-palace=sword]','改点剑宫')
    else{
      await t.action(selected.replace('[aria-pressed=true]',''),'改点旋入目标')
      if(selector==='.star-wheel')await t.close()
    }
  }else t.check(ok,'手拨 '+selector,{deg,selected,...data})
  await t.show(selected)
}
async function save(t,index){
  await t.action('.talent-preset-btn','入方案')
  await t.action(t.by('.preset-slot-card').nth(index).locator('.sheet-actions .ink-action'),'存第'+(index+1)+'案')
  await t.close()
  const state=await t.read()
  t.check(!!state.talentPresets[index],'第'+(index+1)+'案已存')
}
async function restore(t,index){
  await t.action('.talent-preset-btn','读方案')
  const btn=t.by('.preset-slot-card').nth(index).locator('.sheet-actions .ink-primary')
  await t.action(btn,'对读星案')
  if(index===0)await t.shot('swap')
  await t.action(btn,'改用星案')
  await t.gone('dialog[open]')
}
export async function back(t){
  if(await t.by('[data-star-action=back]').isVisible())await t.action('[data-star-action=back]','归盘')
  await t.show('[data-palace=path]')
}
export async function buy(t,id,cost){
  const before=await t.read()
  await t.action('[data-node='+id+']','细看 '+id)
  if(id==='path_breath'||id==='fusion_iron') await t.shot('read-'+id)
  await t.action('dialog[open] .sheet-actions .ink-primary','点亮 '+id)
  const after=await t.read()
  t.check(after.talentRanks[id]===1 && before.talentPoints-after.talentPoints===cost,'星印 '+id,[before.talentPoints,after.talentPoints])
  if(after.pendingCuratedPick || await t.by('.curated-choose-btn').first().isVisible()){
    await t.action(t.by('.curated-choose-btn').first(),'收下机缘')
  }
  await t.gone('dialog[open]')
}
export async function core(t){
  await t.action('[data-star-action=cores]','虚空星孔')
  const slots=t.by('.star-socket-card'), cores=t.by('.star-core-item')
  await t.show(slots.first())
  t.check(await slots.count()===6 && await slots.last().isDisabled(),'六孔与未开门槛')
  await t.action(cores.first(),'镶嵌')
  t.check((await t.read()).starCoreSockets[0]==='sword_core','剑核第一孔')
  await t.action(slots.nth(1),'第二孔')
  await t.action(cores.first(),'移剑核')
  const s=(await t.read()).starCoreSockets
  t.check(s[1]==='sword_core'&&!s[0],'移核不复制',s)
  await t.action(slots.nth(0),'第一孔')
  await t.action(cores.first(),'归第一孔')
  await t.shot('cores')
  await t.close()
}
export async function chart(t){
  await t.gates()
  await t.show('[data-node=path_breath]')
  await t.shot('path')
  t.check(await t.by('[data-palace]').count()===11,'八宫加外垣、星宿、跨系')
  await buy(t,'path_breath',1)
  await save(t,0)
  await rotate(t,'.armillary-dial',-90,'[data-node=sword_pair]')
  await t.shot('sword')
  for(const [id,cost] of [['sword_pair',1],['sword_warmth',1],['sword_break',1],['sword_streak',2],['sword_many',2]]) await buy(t,id,cost)
  await t.shot('sword-after')
  await back(t)
  await save(t,1)
  await core(t)
  await t.action('[data-palace=body]','炼体')
  for(const [id,cost] of [['body_root',1],['body_recover',1],['body_guard',1],['body_blood',2],['body_avatar',1]]) await buy(t,id,cost)
  await t.action('[data-node=body_root]','回看铜皮铁骨')
  await t.action('[data-guide-link=talents-hybrid]','与剑合参')
  await guided(t,'talents-hybrid')
  await t.shot('hybrid')
  await buy(t,'fusion_iron',3)
  await back(t)
  await t.action('[data-palace=constellations]','十二星宿')
  await t.show('[data-star=qisha]')
  t.check(await t.by('[data-star]').count()===12,'十二星宿俱在')
  const seat=Number(await t.by('[data-star][aria-pressed=true]').getAttribute('data-seat'))
  await rotate(t,'.star-wheel',-30,'[data-star][data-seat="'+((seat+1)%12)+'"][aria-pressed=true]')
  await t.shot('constellations')
  await t.action('[data-star=qisha]','七杀孤星')
  await t.action('.sheet-actions .ink-primary:has-text("点亮星宿")','点亮七杀')
  await t.action('.sheet-actions .ink-primary:has-text("迎入星位")','迎入星位')
  await t.gone('dialog[open]')
  await t.shot('constellation-lit')
  await back(t)
  await save(t,2)
  const full=await t.read()
  t.check(full.litConstellations.includes('qisha')&&full.activeConstellations.includes('qisha'),'点亮并在位')
  await restore(t,0)
  t.check(Object.keys((await t.read()).talentRanks).length===1,'切回初星')
  await restore(t,2)
  assert.deepEqual((await t.read()).talentRanks,full.talentRanks)
  await t.action('.talent-dust-btn','星尘')
  await t.action('.sink-actions .ink-primary','升一重')
  if(await t.by('dialog[open]').count())await t.close()
  const upgraded=await t.read()
  t.check(upgraded.starDustLevel===1&&upgraded.starDust===142,'星尘入炉',[upgraded.starDustLevel,upgraded.starDust])
  await t.action('.talent-respec-btn','洗点')
  await t.action('.sheet-actions .ink-primary','确认洗点')
  await t.gone('dialog[open]')
  const reset=await t.read()
  t.check(!Object.keys(reset.talentRanks).length&&reset.litConstellations.includes('qisha')&&reset.talentPoints===35,'洗点留宿',[reset.talentPoints,reset.litConstellations])
  await restore(t,2)
  await t.refresh()
  const current=await t.read()
  for(const key of ['starCoreSockets','talentRanks','talentPoints','litConstellations','activeConstellations','talentPresets'])assert.deepEqual(current[key],full[key],key)
  await t.gates()
  await t.shot('saved')
}
export async function veiled(t){
  await t.gates()
  await t.show('[data-palace=path]')
  t.check(await t.by('[data-palace=hybrid]').getAttribute('data-veiled')==='true','未入道：合参有门槛')
  await t.action('[data-palace=path]','键盘移至洞府','ArrowRight')
  await t.show(t.by('[data-node^="cave_"]').first())
  await back(t)
  await t.action('[data-star-action=cores]','初修者查星孔')
  await t.shot('veiled')
  t.check(await t.by('[data-guide=talents-cores]').count()===1 && !await t.by('.star-core-item').count(),'未开星孔不可镶嵌')
  await t.close()
  await t.action('[data-star-action=omens]','减动观兆')
  await t.show('[data-omen-id=well]')
  await t.shot('still')
  await t.close()
}

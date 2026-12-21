import {preview} from 'vite'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {measure} from '../V8-28C/metrics.mjs'
const [dist,dir,out,...subset]=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright')
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{port:0,host:'127.0.0.1'}})
const b=await chromium.launch(),report=[]
try{
 for(const phone of [true,false])for(const task of subset.length?subset:['hunt','borrow','shape','thunder0','equip']){
  const ctx=await b.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:800},isMobile:phone,hasTouch:phone,serviceWorkers:'block',reducedMotion:'reduce'})
  const p=await ctx.newPage()
  const row={task,phone,errors:[],actions:[],frames:[],ok:false}
  report.push(row)
  p.setDefaultTimeout(10500)
  p.on('pageerror',e=>row.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')row.errors.push(m.text())})
  const shot=async name=>{
   await p.waitForTimeout(320)
   const file=(phone?'phone':'desktop')+'-'+task+'-'+name+'.jpg'
   await p.screenshot({path:out+'/'+file,quality:87})
   const m=await p.evaluate(measure)
   row.frames.push({file,...m})
   assert.deepEqual(m.outer,[0,0]);assert(m.dialogs<=1)
  }
  const act=async s=>{
    const l=(typeof s==='string'?p.locator(s):s).first()
    await l.scrollIntoViewIfNeeded()
    row.actions.push([String(s),await l.boundingBox()])
    await l[phone?'tap':'click']()
  }
  const seed=JSON.parse(fs.readFileSync(dir+'/'+(task==='thunder0'?task:'arms')+'.json'))
  seed.unlockedSystems=[...new Set([...seed.unlockedSystems,'gear','combat'])]
  seed.sceneIntrosSeen=seed.unlockedSystems
  seed.towerAuto.enabled=false
  const key='wendao_changsheng_save_v1'
  const wallet=()=>p.evaluate(key=>{
    const s=JSON.parse(localStorage.getItem(key)),o=s.relicLifetime.items.find(i=>i.id==='old:relic_wooden_sword')
    return [s.spiritStones,s.relicEssence,s.herbs.green_spirit_grass,o?.study26?.fitted,o?.installed?.shape?.branches,s.relicLifetime.items.find(i=>i.id==='r1').scars[0]?.choice,s.relicLifetime.slots.weapon]
  },key)
  try{
    await p.clock.setFixedTime(seed.lastSavedAt)
    await p.addInitScript(({seed,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed))},{seed,key})
    await p.goto('http://127.0.0.1:'+server.httpServer.address().port)
    await p.waitForSelector('.hub-mountain');await p.waitForTimeout(900)
    const dock='[data-hub-entry=dock-gear]'
    if(await p.locator(dock).isVisible())await act(dock)
    else {await act('[data-hub-entry=gates]');await act('[data-route=gear]')}
    await act('[data-original="'+(task==='shape'?'old:relic_wooden_sword':'r1')+'"]')
    await act('.zz .blade')
    await p.waitForTimeout(700) // allow annals and lazy detail controls to settle
    if(task==='hunt'){
      await act('button:text-is("寻器与余位")')
      await act('[data-bridge28=A] > summary')
      row.before=await wallet()
      await act('[data-row28=source] button:enabled')
      const confirm='[data-row28=source][data-armed=true] [data-act28]'
      assert.equal(await p.locator(confirm).count(),1,'missing route confirmation')
      {
        await shot('offer')
        await act('[data-armed=true] button:text-is("取消")')
        row.cancelled=await wallet()
        assert.deepEqual(row.cancelled,row.before)
        await act('[data-row28=source] button:enabled')
        await act(confirm)
      }
      row.after=await wallet()
      assert.deepEqual(row.after,row.before)
      await p.waitForSelector('.guide-spotlight')
      await shot('arrive')
      assert(row.frames.at(-1).spot?.hit)
      assert.equal(row.frames.at(-1).spot.overlap,0)
    }else{
      if(task==='thunder0')await act('[data-relic-tab=雷痕]')
      const title={equip:'试招',borrow:'试招',shape:'温养与改铸',thunder0:'炼雷'}[task]
      await act('[data-bridge28=B] > summary:text-is("'+title+'")')
      if(task==='equip'){
        row.trialBefore=await wallet()
        await act('[data-operation=self-shape]')
        await p.getByText(/试演 · 伤敌 \/ 受创/).first().waitFor()
        await shot('trial')
        row.trialAfter=await wallet()
        assert.deepEqual(row.trialAfter,row.trialBefore)
        assert.equal(await p.locator('.zz').getAttribute('data-relic-id'),'r1')
      }
      if(task==='shape')await act('summary:text-is("试演与塑形")')
      const action=p.locator('[data-bridge28=B][open] [data-act28]:enabled').filter({hasText:{equip:'换上此物',borrow:'借招',shape:'塑形·分锋',thunder0:'留待日后'}[task]}).first()
      row.before=await wallet()
      await act(action);await shot('price')
      assert.deepEqual(await wallet(),row.before)
      if(task==='equip'){
        assert(await p.locator('[data-armed=true] button:text-is("取消")').evaluate(e=>e===document.activeElement))
        await p.keyboard.press('Escape')
        await p.waitForTimeout(180)
        assert(await action.evaluate(e=>e===document.activeElement))
      }else await act('[data-armed=true] button:text-is("取消")')
      row.cancelled=await wallet()
      assert.deepEqual(row.cancelled,row.before)
      await act(action);await act(action)
      await shot('paid');row.paid=await wallet()
      if(task==='borrow')assert.deepEqual(row.paid.slice(0,4),[3952,8,9,'silk-recall'])
      if(task==='shape')assert.deepEqual([row.paid[2],row.paid[4]],[8,1])
      if(task==='thunder0')assert.equal(row.paid[5],'later')
      if(task==='equip'){
        assert.equal(row.before[6],'old:relic_wooden_sword')
        assert.equal(row.paid[6],'r1')
        const back='[data-operation=reverse]'
        assert(await p.locator(back).evaluate(el=>{
          const r=el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }),'undo must be immediately reachable')
        await act(back);await shot('return')
        await act(back);await shot('returned')
        assert.deepEqual(await wallet(),row.before)
      }
      await p.reload();await p.waitForSelector('.hub-mountain');await p.waitForTimeout(600)
      row.after=await wallet();assert.deepEqual(row.after,task==='equip'?row.before:row.paid)
    }
    assert.deepEqual(row.errors,[]);row.ok=true
  }catch(e){row.failure=e.message.slice(0,280);await shot('failure').catch(()=>{})}
  finally{console.log(phone,task,row.ok,row.failure??'');await ctx.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2))}
 }
 assert(report.every(r=>r.ok))
}finally{await b.close();await server.close()}

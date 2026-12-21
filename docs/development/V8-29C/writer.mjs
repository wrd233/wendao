// Failure injection only in fresh isolated fixture contexts. Real UI/Store/V21 writer.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {preview} from 'vite'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {hash} from '../V8-28C/audit.mjs'
const [dist,out]=process.argv.slice(2)
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright')
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{port:0,host:'127.0.0.1'}})
const b=await chromium.launch(),report=[]
fs.mkdirSync(out,{recursive:true})
try{
 for(const phone of [true,false])for(const test of ['burst','quota']){
  const ctx=await b.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:800},isMobile:phone,hasTouch:phone,serviceWorkers:'block',reducedMotion:'reduce'})
  const p=await ctx.newPage()
  const fixture=JSON.parse(fs.readFileSync('docs/development/V8-28C/fixtures/lessonUsed.json'))
  fixture.realmIndex=3;fixture.spiritStones=4000;fixture.relicEssence=9
  fixture.unlockedSystems=[...new Set([...fixture.unlockedSystems,'combat','gear'])]
  fixture.sceneIntrosSeen=fixture.unlockedSystems
  fixture.towerAuto.enabled=false
  const key='wendao_changsheng_save_v1'
  const result={phone,test,hash:hash(JSON.stringify(fixture)),errors:[],ok:false}
  report.push(result)
  p.on('pageerror',e=>result.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())})
  const read=()=>p.evaluate(key=>{
    const s=JSON.parse(localStorage.getItem(key))
    return [s.spiritStones,s.relicEssence,...s.relicLifetime.items.map(x=>[x.id,x.enhance??0])]
  },key)
  const tap=async l=>l.first()[phone?'tap':'click']()
  try{
    await p.clock.setFixedTime(fixture.lastSavedAt)
    await p.addInitScript(({key,fixture})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(fixture))},{key,fixture})
    await p.goto('http://127.0.0.1:'+server.httpServer.address().port)
    await p.waitForSelector('.hub-mountain')
    await p.waitForTimeout(850)
    await tap(p.locator('[data-hub-entry=dock-gear]'))
    await tap(p.locator('[data-original="r1"]'))
    await tap(p.locator('.zz .blade'))
    await p.waitForTimeout(700)
    await tap(p.locator('[data-bridge28=B] > summary:text-is("温养与改铸")'))
    const warm=p.locator('[data-act28]:enabled').filter({hasText:'温养'}).first()
    result.before=await read()
    await tap(warm)
    await p.waitForSelector('[data-armed=true]')
    await p.waitForTimeout(350)
    assert.deepEqual(await read(),result.before)
    if(test==='quota')await p.evaluate(key=>{
      const write=Storage.prototype.setItem
      window.failures=0
      Storage.prototype.setItem=function(k,v){
        if(k===key){window.failures++;throw new DOMException('test quota','QuotaExceededError')}
        return write.call(this,k,v)
      }
    },key)
    const rect=await warm.boundingBox()
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2
    result.releases=await p.evaluate(()=>{window.releaseLog=[];document.addEventListener('pointerup',e=>window.releaseLog.push([e.isTrusted,Math.round(e.timeStamp),e.target.closest('button')?.innerText]),true);return []})
    for(let n=0;n<(test==='burst'?3:1);n++){
      if(phone)await p.touchscreen.tap(x,y)
      else await p.mouse.click(x,y)
    }
    await p.waitForTimeout(600)
    result.releases=await p.evaluate(()=>window.releaseLog)
    result.status=await p.locator('body').innerText()
    await p.screenshot({path:out+'/'+(phone?'phone':'desktop')+'-'+test+'.jpg',quality:86})
    result.after=await read()
    if(test==='burst'){
      assert.equal(result.releases.length,3)
      assert.deepEqual(result.after,[3988,9,['old:relic_wooden_sword',0],['r1',1],['r2',0]])
    }else{
      result.failures=await p.evaluate(()=>window.failures)
      assert(result.failures>0)
      assert.deepEqual(result.before,result.after)
      assert.doesNotMatch(result.status,/已办妥|温养成功/)
      assert.match(result.status,/未能保存|存档|保存失败|暂时办不了/)
    }
    await p.reload();await p.waitForSelector('.hub-mountain');await p.waitForTimeout(450)
    result.reloaded=await read()
    assert.deepEqual(result.after,result.reloaded)
    assert.deepEqual(result.errors,[])
    result.ok=true
  }catch(e){result.error=e.message.slice(0,360)}
  finally{console.log(phone,test,result.ok,result.error??'');await ctx.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2))}
 }
 assert(report.every(r=>r.ok))
}finally{await b.close();await server.close()}

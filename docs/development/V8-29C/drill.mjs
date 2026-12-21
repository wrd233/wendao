import {preview} from 'vite'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {measure} from '../V8-28C/metrics.mjs'
const [dist,out,stress]=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright')
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{port:0,host:'127.0.0.1'}})
const b=await chromium.launch()
try{
 for(const width of stress?[390]:[320,390,1280]){
  const phone=width!==1280
  const ctx=await b.newContext({viewport:{width,height:width===320?664:phone?844:800},isMobile:phone,hasTouch:phone,serviceWorkers:'block',reducedMotion:'reduce'})
  const p=await ctx.newPage(),events=[],errors=[],shots=[]
  p.setDefaultTimeout(18000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.exposeFunction('pointerSample',e=>events.push(e))
  await p.addInitScript(()=>{for(const type of ['pointerdown','pointermove','pointerup'])document.addEventListener(type,e=>{
   if(type!=='pointermove'||e.buttons)window.pointerSample([Math.round(performance.now()),type,e.pointerType,e.clientX,e.clientY,e.target.closest('button')?.innerText])
  },true)})
  const shot=async name=>{
   await p.screenshot({path:out+'/'+width+'-'+name+'.jpg',quality:86})
   const m=await p.evaluate(measure)
   shots.push({name,...m})
   assert.deepEqual(m.outer,[0,0]);assert(m.dialogs<=1)
  }
  const act=async s=>p.locator(s).first()[phone?'tap':'click']()
  try{
   await p.goto('http://127.0.0.1:'+server.httpServer.address().port)
   await p.waitForSelector('.hub-quest-slip')
   await act('[data-guide=dantian]')
   await p.waitForFunction(()=>document.querySelector('.hub-quest-slip')?.innerText.includes('冲开'),null,{timeout:45000})
   await act('.hub-quest-slip');await act('[data-inner-act=unseal]')
   await p.getByText(/^归山$/).first()[phone?"tap":"click"]()
   await act('.hub-quest-slip')
   await p.waitForSelector('.vt-study')
   await p.waitForTimeout(750)
   if(await p.locator('[data-coach] button:has-text("跳过")').count())await act('[data-coach] button:has-text("跳过")')
   await act('.vt-study');await shot('arc')
   await act('.vt-rehearse button:text-is("极闪")');await shot('tip')
   await act('.vt-rehearse button:text-is("化解")');await shot('learnt')
   await act('.vt-rehearse button:text-is("回塔前")')
   if(stress){
    const c=await ctx.newCDPSession(p)
    await c.send('Emulation.setCPUThrottlingRate',{rate:6})
    await p.evaluate(()=>{
     window.frameGaps=[]
     let prev
     requestAnimationFrame(function tick(t){
      if(prev)window.frameGaps.push(Math.round(t-prev))
      prev=t;requestAnimationFrame(tick)
     })
    })
   }
   await act('[data-guide=tower-enter]')
   const stick=p.locator('[data-ink=stick]')
   await stick.waitFor();await p.waitForTimeout(320)
   const box=await stick.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
   if(phone){
    const c=await ctx.newCDPSession(p)
    for(const [type,d] of [['touchStart',0],['touchMove',17],['touchMove',30],['touchEnd',null]]){
     await c.send('Input.dispatchTouchEvent',{type,touchPoints:d===null?[]:[{x:x+d,y:y-d/2}]})
     await p.waitForTimeout(90)
    }
   }else{await p.keyboard.down('ArrowRight');await p.waitForTimeout(300);await p.keyboard.up('ArrowRight')}
   await p.waitForSelector('[data-ink=mode][aria-pressed=false]')
   await shot('hand');await act('[data-ink=dash]');await shot('dash')
   await act('[data-ink=guard]');await shot('guard')
   await act('[data-ink=mode]');await p.waitForSelector('[data-ink=mode][aria-pressed=true]');await shot('auto')
   if(stress){
    const gaps=await p.evaluate(()=>window.frameGaps)
    fs.writeFileSync(out+'/gaps.json',JSON.stringify(gaps))
    assert(gaps.length>5)
   }
   assert.deepEqual(errors,[]);console.log(width,events.length)
  }finally{
   fs.writeFileSync(out+'/'+width+'.json',JSON.stringify({events,errors,shots}))
   await ctx.close()
  }
 }
}finally{await b.close();await server.close()}

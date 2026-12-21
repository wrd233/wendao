import {preview} from 'vite'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {measure} from '../V8-28C/metrics.mjs'
const [dist,out,screen='320']=process.argv.slice(2)
const width=Number(screen),height=width===320?680:844,top=width===320?32:47,bottom=width===320?24:34
mkdirSync(out,{recursive:true})
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright')
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{port:0,host:'127.0.0.1'}})
const b=await chromium.launch(),errors=[],steps=[]
try{
 const ctx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
 const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom,left:0,right:0}})
 await p.goto('http://127.0.0.1:'+server.httpServer.address().port)
 await p.waitForSelector('.hub-quest-slip')
 const inset=await p.evaluate(()=>{
  const e=document.createElement('div')
  e.style='position:fixed;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'
  document.body.appendChild(e)
  const s=getComputedStyle(e),v=[s.paddingTop,s.paddingBottom]
  e.remove();return v
 })
 assert.deepEqual(inset,[top+'px',bottom+'px'])
 async function step(name,selector,click=true){
   const target=p.locator(selector).first()
   await target.waitFor()
   await p.waitForTimeout(450)
   const m=await p.evaluate(measure)
   const box=await target.boundingBox()
   const hit=await target.evaluate(e=>{
     const r=e.getBoundingClientRect()
     return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   })
   steps.push({name,box,hit,...m})
   await p.screenshot({path:out+'/'+name+'.jpg',quality:86})
   writeFileSync(out+'/report.json',JSON.stringify({inset,errors,steps},null,2))
   assert(hit&&box.y>=top&&box.y+box.height<=height-bottom,name+' intersects unsafe area')
   assert.deepEqual(m.outer,[0,0]);assert(m.dialogs<=1)
   if(click)await target.tap()
 }
 await step('breath','[data-guide=dantian]')
 await p.waitForFunction(()=>document.querySelector('.hub-quest-slip')?.innerText.includes('冲开'))
 await step('enough','.hub-quest-slip')
 await step('node','[data-inner-act=unseal]')
 await p.getByText(/^归山$/).first().tap()
 await step('back','.hub-quest-slip')
 await step('gate','[data-guide=tower-enter]')
 await step('dash','[data-ink=dash]')
 await step('guard','[data-ink=guard]')
 assert.deepEqual(errors,[])
 console.log('PASS',inset,steps.length)
}finally{await b.close();await server.close()}

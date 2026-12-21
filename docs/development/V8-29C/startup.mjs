// First visit with no service worker. Compare requests through two seconds of idle mountain.
import {preview} from 'vite'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [base,dist,file]=process.argv.slice(2)
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright')
const b=await chromium.launch()
const rows=[]
try{
 for(const width of [390,1280])for(const side of ['base','dist']){
  const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(side==='base'?base:dist)},preview:{port:0,host:'127.0.0.1'}})
  const ctx=await b.newContext({viewport:{width,height:width===390?844:800},serviceWorkers:'block',isMobile:width===390,hasTouch:width===390})
  try{
    const p=await ctx.newPage(),assets=[],errors=[]
    p.on('request',r=>{const url=new URL(r.url());if(url.protocol==='http:')assets.push(url.pathname)})
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto('http://127.0.0.1:'+server.httpServer.address().port)
    await p.waitForSelector('[data-first] [data-guide=dantian]')
    await p.waitForTimeout(2000)
    const files=await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin)).map(r=>[new URL(r.name).pathname,r.decodedBodySize,Math.round(r.startTime)]))
    const bytes=files.reduce((n,r)=>n+r[1],0)
    const bundles=assets.filter(x=>/\.(js|css)$/.test(x)).map(x=>x.replace(/-[\w-]{8}\./,'.')).sort()
    rows.push({side,width,assets,files,bytes,bundles,errors})
    console.log(side,width,bundles.length,bytes)
    assert.deepEqual(errors,[])
  }finally{await ctx.close();await server.close()}
 }
 writeFileSync(file,JSON.stringify(rows,null,2)+'\n')
 for(const i of [0,2]){
   const added=rows[i+1].bundles.filter(x=>!rows[i].bundles.includes(x))
   assert.deepEqual(added,[])
   assert(!rows[i+1].assets.some(x=>/tech_|v8-29c|atlas\.png/.test(x)))
 }
}finally{await b.close()}

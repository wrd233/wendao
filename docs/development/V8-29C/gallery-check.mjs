import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright')
const b=await chromium.launch()
try{
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(new URL('./GALLERY.html',import.meta.url).href)
 for(const width of [390,1280]){
  await p.setViewportSize({width,height:width===390?844:800})
  await p.selectOption('#device',width===390?'phone':'desktop')
  assert.equal(await p.locator('#moment option').count(),23)
  for(let i=0;i<23;i++){
   await p.selectOption('#moment',{index:i})
   const sizes=await p.evaluate(async()=>{
     await Promise.all([...document.images].map(i=>i.decode()))
     return [...document.images].map(i=>i.naturalWidth)
   })
   assert.deepEqual(sizes,Array(4).fill(width))
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  for(const url of await p.locator('a').evaluateAll(as=>as.map(a=>a.href)))assert(existsSync(fileURLToPath(url)),url)
 }
 assert.deepEqual(errors,[])
 console.log('PASS 184 images')
}finally{await b.close()}

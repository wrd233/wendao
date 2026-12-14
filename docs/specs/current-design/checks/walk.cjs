const display=require('./display.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'screens')
fs.mkdirSync(dir,{recursive:true})
display(async(b,url)=>{
const errors=[],rows=[]
for(const [width,height] of [[1280,800],[390,844],[320,568],[844,390],[768,1024],[1024,768],[680,370],[1440,900]]){
 const phone=width<900,p=await b.newPage({viewport:{width,height},hasTouch:phone,reducedMotion:phone?'reduce':'no-preference'})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('requestfailed',r=>errors.push(r.url()))
 p.setDefaultTimeout(4000)
 await p.goto(url)
 const el=(k)=>p.locator((['seal','clear','hire'].includes(k)?'dialog ':'#page ' )+'[data-go="'+k+'"]').first()
 const tap=async k=>{await el(k).focus();await el(k)[phone?'tap':'click']()}
 const seen=async t=>assert((await p.locator('body').innerText()).includes(t),t)
 async function snap(name){
  await p.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready;window.scrollTo(0,0)})
  const a=await p.evaluate(()=>{
   const rect=e=>e.getBoundingClientRect(),nav=rect(document.querySelector('nav')),all=[...document.querySelectorAll('button')].filter(x=>rect(x).width)
   const hidden=[]
   for(const x of all){
    if(document.querySelector('dialog[open]')&&!x.closest('dialog'))continue
    x.scrollIntoView({block:'center',inline:'nearest'})
    const r=rect(x),m=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
    if(!x.contains(m)||r.x<0||r.right>innerWidth+.5||r.height<44||r.width<44||(!x.closest('nav,dialog')&&r.left<nav.right&&r.bottom>nav.top&&r.top<nav.bottom)) hidden.push(x.dataset.go)
   }
   window.scrollTo(0,0)
   return {overflow:document.documentElement.scrollWidth-innerWidth,height:document.documentElement.scrollHeight,hidden,actions:all.length}
  })
  rows.push({width,name,...a})
  if(a.overflow||a.hidden.length)errors.push([width,name,a])
  if([1280,390].includes(width)||['home','map','preview'].includes(name)&&[320,844].includes(width))
    await p.screenshot({path:path.join(dir,width+'-'+name+'.jpg'),quality:88,animations:'disabled',fullPage:width<801&&width<height&&name!=='preview'})
 }
 await snap('home')
 await tap('cause');await snap('cause');await tap('cave');await snap('cave');await tap('water')
 await p.keyboard.press('Escape')
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.go),'water')
 await tap('water');await tap('hire');await seen('水已回炉')
 await p.reload();await seen('水已回炉');await tap('back')
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.go),'cave')
 await tap('cave');await tap('stop');await seen('再分一眼泉');await tap('water');await tap('hire');await seen('1,320')
 await tap('fight');await snap('fight');await tap('traces')
 for(let i=0;i<5;i++)await tap('tick'+i)
 await seen('12.9');await snap('map')
 await tap('kit');await snap('kit');await tap('late');await tap('retry');await tap('next');await seen('823.68');await snap('play');await tap('run');await tap('run');await p.reload();await seen('一剑过潭');await tap('finish');await seen('1,200');await snap('win')
 await tap('friend');await snap('friend');await tap('book');await snap('book');await tap('rebirth');await snap('rebirth')
 await tap('preview');await snap('preview');await p.locator('dialog [data-go="cancel"]').click()
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.go),'preview')
 await tap('preview');await p.reload();await seen('尚未落定')
 await tap('preview');await tap('seal');await seen('375 石');await snap('new');await tap('book');await seen('清玄受剑')
 await tap('reset');await tap('clear');await tap('rebirth');await tap('swap');await tap('preview');await tap('seal')
 await seen('75 石');await tap('book');await seen('候潮入囊')
 await p.close()
 console.log(width,errors.length)
}
fs.writeFileSync(path.join(dir,'inspection.json'),JSON.stringify({chrome:b.version(),errors,rows},null,2))
console.log(JSON.stringify(errors.slice(0,4)))
assert.deepEqual(errors,[])
}).catch(e=>{console.error(e);process.exitCode=1})

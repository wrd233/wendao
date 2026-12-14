const assert=require('node:assert/strict')
require('./display.cjs')(async(b,url)=>{
 const p=await b.newPage({viewport:{width:390,height:844}})
 await p.goto(url)
 const key=async k=>{await p.locator('#page [data-go='+k+']').first().focus();await p.keyboard.press('Enter')}
 for(const k of ['fight','traces','kit','late','retry','run'])await key(k)
 await p.waitForFunction(()=>document.querySelector('.track').value==='17',null,{timeout:20000})
 assert((await p.locator('#meters').innerText()).includes('11.6'))
 await p.keyboard.press('Tab')
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.go),'next')
 for(const k of ['finish','again','book'])await key(k)
 assert((await p.locator('main').innerText()).includes('迟归破冰'))
 console.log('11.6s / focus / archive OK')
}).catch(e=>{console.error(e);process.exitCode=1})

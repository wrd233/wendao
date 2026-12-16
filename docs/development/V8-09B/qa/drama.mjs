import assert from 'node:assert/strict'
const acts={
  well:{last:9,capture:[5,6],name:'月食井纹'},
  ferry:{last:11,capture:[4,5,10],name:'停船一班'},
  river:{last:11,capture:[6,10],name:'千里断流'}
}
export async function drama(t,id,pick,replay=false){
  const p=t.page
  const {last,capture,name}=acts[id]
  const mode=replay?'重温':'观戏'
  const trace=[]
  const entry=p.locator('[data-star-act="'+id+'"]:visible')
  await t.action(entry.first(),mode+' · '+name)
  const stage=p.locator('dialog[open][data-avg=stage][data-volume="star-'+id+'"]')
  await stage.waitFor()
  if(replay){
    await t.action(stage.locator('[data-avg=skip]'),'重温 · 直至旧选')
    await stage.locator('[data-star-ending="'+pick+'"]').waitFor()
    assert.equal(await stage.locator('[data-star-choice]').count(),0)
    if(id==='ferry')await t.shot('replay-ferry')
  }else{
    for(let beat=0;beat<=last;beat++){
      await p.locator('dialog[open][data-avg=stage][data-beat="'+beat+'"]').waitFor()
      const ready=()=>stage.getAttribute('data-ready')
      const next=stage.locator('[data-avg=advance]')
      if(await ready()!=='true')await t.action(next,'读全 · '+id+' '+beat)
      await p.locator('dialog[open][data-avg=stage][data-beat="'+beat+'"][data-ready=true]').waitFor()
      if(capture.includes(beat))await t.shot('play-'+id+'-'+beat,750)
      const line=await stage.locator('[data-avg=line]').innerText()
      assert.ok(line.trim(),id+': line '+beat+' visible')
      const portraits=await stage.locator('[data-portrait][data-visible=true]').evaluateAll(els=>els.map(e=>e.dataset.portrait))
      trace.push({beat,line,portraits})
      if(beat<last)await t.action(next,'续读 · '+id+' '+beat)
    }
    const visible=[...new Set(trace.flatMap(record=>record.portraits))]
    const expected={well:['asheng'],ferry:['liu-tingchao','ferryman-guest'],river:['keeper','lu-qinghe']}
    t.check(expected[id].every(x=>visible.includes(x)),'三折立绘 · '+id,visible)
    const options=stage.locator('[data-star-choice]')
    await options.first().waitFor()
    assert.equal(await options.count(),2)
    await t.shot('choose-'+id)
    await t.action(stage.locator('[data-star-choice="'+pick+'"]'),name+' · 第'+(pick+1)+'签')
    await stage.locator('[data-star-ending="'+pick+'"]').waitFor()
    await t.shot('ending-'+id)
  }
  const ending=await stage.locator('[data-star-ending]').innerText()
  await t.action(stage.locator('[data-star-close]'),'收卷 · '+id)
  await stage.waitFor({state:'hidden'})
  if(t.phase!=='round1'){
    const expected=replay?'[data-star-act='+id+']':'[data-omen-next]'
    await p.waitForFunction(selector=>document.activeElement?.matches(selector),expected)
    t.check(await t.by(expected).evaluate(element=>{
      const r=element.getBoundingClientRect()
      return element.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }),'合卷后焦点可达 '+mode,expected)
  }
  t.run.plays??=[]
  t.run.plays.push({id,name,pick,ending,replay,trace})
}

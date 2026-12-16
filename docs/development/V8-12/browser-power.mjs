import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

const dream='[data-dream-view=live] canvas[aria-label^="幻境斗法"]';

async function hidden(io,key) {
  const {page,windowState}=io;
  const stats=()=>page.evaluate(k=>{
    const m=window.__inkFrames;
    return {at:Math.round(performance.now()),hidden:document.hidden,ticks:m.ticks,frames:m.draws[k]?.length??0,
      pending:m.pending,hiddenDraws:m.hiddenDraws,hiddenTicks:m.hiddenTicks,
      last:m.visible.at(-1)?.state};
  },key);
  const prior=await stats();
  await windowState('minimized');
  try {
    await wait(150);
    const a=await stats();
    assert(a.hidden && a.last==='hidden');
    await wait(950);
    const b=await stats();
    assert(b.hidden);
    await windowState('normal');
    await wait(410);
    const c=await stats();
    assert(!c.hidden && c.last==='visible');
    const result={hiddenMs:b.at-a.at,draws:b.hiddenDraws-prior.hiddenDraws,
      calls:b.hiddenTicks-prior.hiddenTicks,pending:b.pending,resumeDraws:c.frames-b.frames};
    if(io.report.phase!=='baseline') {
      assert.equal(result.draws,0);
      assert.equal(result.calls,0);
      assert.equal(result.pending,0);
    }
    if(key!=='hub') assert(result.resumeDraws>0,'painting did not resume');
    return result;
  } finally {if((await stats()).hidden) await windowState('normal');}
}

async function sample(io,key,canvas,cap) {
  const {page,dpr}=io;
  await page.waitForFunction(k=>window.__inkFrames.draws[k]?.length>=3,key);
  const start=await page.evaluate(()=>({at:performance.now(),ticks:window.__inkFrames.ticks}));
  await wait(1650);
  const data=await page.evaluate(({key,canvas,start})=>{
    const el=document.querySelector(canvas);
    const {width,height}=el.getBoundingClientRect();
    const m=window.__inkFrames;
    const t=m.draws[key].filter(v=>v>=start.at), len=t.length;
    const gaps=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b);
    const ms=performance.now()-start.at;
    const round=x=>Math.round(x*10)/10;
    return {dpr:window.devicePixelRatio,scale:round(Math.max(el.width,el.height)/Math.max(width,height)),css:[width,height],size:[el.width,el.height],pixels:el.width*el.height,
      ms:round(ms),raf:m.ticks-start.ticks,draws:len,fps:round(len*1000/ms),
      gapMsP50:round(gaps[Math.floor(gaps.length/2)]),gapMsP95:round(gaps[Math.floor(gaps.length*.95)])};
  },{key,canvas,start});
  assert(data.draws>2); assert.equal(data.dpr,dpr,'DPR measurement '+JSON.stringify(data));
  if(io.report.phase!=='baseline') {
    const max=Math.max(...data.css)*Math.min(dpr,cap);
    assert(Math.max(...data.size)<=max+1,'pixel cap failed '+JSON.stringify(data));
    assert(data.fps<=(cap===2?62:32),'cadence failed '+JSON.stringify(data));
  }
  return data;
}

export async function power(io) {
  const {at,page,use,open,tab,snap,shut,step,hub,report}=io;
  const baseline=report.phase==='baseline';
  const modes=baseline ? [['original',3]] : [['rich',2],['eco',1.25],['still',1]];
  for(const [mode,cap] of modes) {
    if(!baseline) {
      await open('power');
      await use('[data-power='+mode+']');
      await at('html[data-ink-power='+mode+']').waitFor({state:'attached'});
      await snap('power-'+mode);
      if(mode==='eco') {
        await io.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        await at('html[data-ink-power=still]').waitFor({state:'attached'});
        await snap('reduced');
        assert.equal(await page.evaluate(()=>localStorage.getItem('wendao:ink-power')),'eco');
        await io.cdp.send('Emulation.setEmulatedMedia',{features:[]});
        await at('html[data-ink-power=eco]').waitFor({state:'attached'});
        step('system-motion',{before:'eco',reduced:'still',resumed:'eco'});
      }
      if(mode==='rich') {
        await tab('local');
        await snap('local');
      }
      await shut();
    }
    const animations=await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running' &&
      a.effect?.getTiming().iterations===Infinity).length);
    if(mode==='eco'||mode==='still') assert.equal(animations,0);
    step('hub-'+mode,{animations,...await hidden(io,'hub')});
    await use('[data-hub-entry=combat]');
    await use('[data-route=dream]');
    await use('[data-tower=dream-enter]');
    await use(at('[data-dream-choice]').first());
    await at(dream).waitFor();
    const frames=await sample(io,'dream',dream,cap);
    await snap('dream-'+mode);
    const background=await hidden(io,'dream');
    step('dream-'+mode,{...frames,background});
    await use(page.getByRole('button',{name:'收招',exact:true}));
    await use('[data-tower=dream-leave]');
    await use('.scene-back-btn');
    await hub();
  }
}

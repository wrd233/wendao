import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

// Passively read the actual production DOM. No paused animations, CSS injection,
// virtual frame clock, app callbacks or replacement of the game's timers.
function watch(capture) {
  const stage = document.querySelector('.wj-stage');
  const frames = [], events = [], started = performance.now();
  const round = n => Math.round(n*100)/100;
  let phase = stage.dataset.fxPhase, raf = 0;
  const now = ()=>round(performance.now()-started);
  const sample = () => {
    if (!stage.isConnected) return;
    const meters = {};
    for (const el of stage.querySelectorAll('[data-meter]')) {
      const width = kind => round(el.querySelector('[data-fill='+kind+']')?.getBoundingClientRect().width ?? 0);
      meters[el.dataset.meter] = [width('main'), width('trail'), el.querySelector('[data-roll]')?.textContent];
    }
    const marks = [...stage.querySelectorAll('[data-fx-mark]')].map(n=>n.dataset.fxMark);
    const words = [...stage.querySelectorAll('[data-fx-text]')].map(n=>n.innerText || n.textContent);
    const slip = stage.querySelector('[data-fx-flight=fxSlip]')?.getBoundingClientRect();
    const cards = [...stage.querySelectorAll('[data-fx-flight=fxDeal]')];
    const delays = cards.map(c=>c.getAnimations({subtree:true}).map(a=>a.effect?.getTiming().delay)
      .filter(t=>Number.isFinite(t)).sort((a,b)=>b-a)[0] ?? 0);
    const lost = stage.querySelectorAll('[data-fx-flight=fxDiscard]').length;
    frames.push({ t:now(), phase, marks, words, meters, lost, delays,
      slip:slip ? [round(slip.x+slip.width/2),round(slip.y+slip.height/2)] : undefined });
  };
  const observe = new MutationObserver(()=>{
    if (phase === stage.dataset.fxPhase) return;
    phase = stage.dataset.fxPhase;
    events.push([phase, now()]);
    sample();
    if (Object.hasOwn(capture,phase)) {
      const label = capture[phase];
      delete capture[phase];
      window.swordFrame(label,phase);
    }
  });
  observe.observe(stage, { attributes:true, attributeFilter:['data-fx-phase'] });
  const tick = () => {
    sample();
    if (stage.isConnected && now() < 5000) raf = requestAnimationFrame(tick);
  };
  tick();
  window.endWatch = () => {
    observe.disconnect();
    cancelAnimationFrame(raf);
    sample();
    return { events, frames, fast:stage.dataset.fxFast, power:stage.dataset.fxPower };
  };
}

function summarize({ events, frames, fast, power }) {
  const uniq = values => [...new Set(values)];
  const phase0 = events[0]?.[1] ?? 0;
  const delta = t => Math.round((t-phase0)*10)/10;
  const meter = {};
  for (const key of Object.keys(frames[0].meters)) {
    const samples = frames.filter(f=>f.meters[key]);
    const all = samples.map(f=>f.meters[key]);
    const changed = uniq(all.map(m=>m[2]));
    const gaps = all.map(([a,b])=>Math.round(Math.abs(a-b)*100)/100);
    const gap = Math.max(...gaps);
    if (!gap && changed.length < 2) continue;
    const peak = gaps.indexOf(gap);
    meter[key] = { gap, numbers:changed, at:delta(samples[peak].t), peak:all[peak], last:all.at(-1) };
  }
  const slips = frames.flatMap(f=>f.slip ? [f.slip] : []);
  const delays = frames.map(f=>f.delays).sort((a,b)=>b.length-a.length ||
    Math.max(0,...b)-Math.max(0,...a))[0];
  return { power,fast:fast==='true',frames:frames.length,phases:events.map(([p,t])=>[p,delta(t)]),
    marks:uniq(frames.flatMap(f=>f.marks)), words:uniq(frames.flatMap(f=>f.words)),
    discarded:Math.max(...frames.map(f=>f.lost)),delays,
    ...(slips.length && { flight:[slips[0],slips[Math.floor(slips.length/2)],slips.at(-1)] }), meter };
}

export async function listen(io) {
  const queue = [];
  await io.page.exposeFunction('swordFrame', (id,phase) => {
    queue.push((async () => {
      if (phase==='deal') await wait(85);
      const photo = await io.photo(id);
      const after = await io.page.evaluate(()=>document.querySelector('.wj-stage')?.dataset.fxPhase || 'gone');
      io.info.screens.push({...photo, size:[io.info.width, io.info.height], trigger:phase, after});
    })());
  });
  io.take = async (name, move, capture={}, tail=410) => {
    await io.page.evaluate(watch, capture);
    await move();
    await wait(30);
    await io.page.waitForFunction(()=>{
      const s = document.querySelector('.wj-stage');
      return !s || ['idle','still'].includes(s.dataset.fxPhase);
    });
    if (tail) await wait(tail);
    const out = summarize(await io.page.evaluate(()=>window.endWatch()));
    await Promise.all(queue.splice(0));
    io.step(name, out);
    return out;
  };
}

export function phaseCheck(trace, pattern) {
  const phases = trace.phases.map(([phase])=>phase);
  if (trace.power === 'still') {
    assert(!trace.flight && !trace.delays.length);
    assert(phases.every(p=>['still','idle'].includes(p)));
    return;
  }
  assert.deepEqual(phases.filter(p=>p!=='idle'), pattern.split(' '));
}

export function trails(trace, ...keys) {
  for (const key of keys) {
    const meter = trace.meter[key];
    assert(meter && meter.gap > 1, 'no moving afterimage: '+key);
    assert(meter.numbers.length >= 3, 'no intermediate visible number: '+key);
    assert(Math.abs(meter.last[0]-meter.last[1]) < 1, 'afterimage never caught up: '+key);
  }
}

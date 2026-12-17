import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

// Canvas instrumentation reads real transforms on the real page. It never
// advances the clock, suppresses calls, edits the store or alters game data.
function monitorInk() {
  const ctx = CanvasRenderingContext2D.prototype;
  const observed = { glyphs:[], shots:[], terrain:0, sprites:0, field:0, lesson:0, hidden:0 };
  window.__diorama = observed;
  const first = '.rts-stage > canvas:first-of-type';
  const board = '.rts-stage > canvas:last-of-type';
  const lesson = '[data-tutorial-board]';
  const clear = ctx.clearRect;
  ctx.clearRect = function (...args) {
    const c = this.canvas;
    if (c.matches?.(board)) observed.field++;
    if (c.matches?.(first)) observed.terrain++;
    if (c.matches?.(lesson)) { observed.lesson++; observed.glyphs=[]; }
    if (c.isConnected && document.hidden && c.matches?.(board+','+first+','+lesson)) observed.hidden++;
    return clear.apply(this,args);
  };
  const draw = ctx.drawImage;
  ctx.drawImage = function (src, ...args) {
    if ((src instanceof HTMLCanvasElement || src instanceof OffscreenCanvas) &&
        !src.isConnected && this.canvas.matches?.(board)) observed.sprites++;
    return draw.call(this,src,...args);
  };
  const text = ctx.fillText;
  ctx.fillText = function (label,x,y,...rest) {
    const c = this.canvas;
    if (c.matches?.(lesson) && label && x === 0 && observed.glyphs.length < 60) {
      const t = this.getTransform();
      observed.glyphs.push([String(label),y,t.e/c.width,t.f/c.height,t.a/c.width,t.d/c.height]);
    }
    if (c.matches?.(board) && /^截击/.test(label)) {
      const t = performance.now();
      if (!observed.shots.length || observed.shots.at(-1).at + 600 < t)
        observed.shots.push({at:Math.round(t),text:String(label),frame:observed.field});
    }
    return text.call(this,label,x,y,...rest);
  };
}

// Measure the currently operating layer, never an inert backdrop. A lotus
// petal intentionally covers some background; its own hit area is checked,
// including disabled petals. The same terrain is also checked without petals.
function measure() {
  const top = [...document.querySelectorAll('dialog[open]')].at(-1);
  const surface = top || document.querySelector('.rts-sandbox') || document.querySelector('[data-world-map]');
  const root = document.documentElement;
  const round = n => Math.round(n*100)/100;
  const bad = {};
  const flag = (label,item) => (bad[label] ??= []).push(item);
  if (root.scrollHeight>innerHeight || root.scrollWidth>innerWidth)
    flag('page',[root.scrollWidth,root.scrollHeight]);
  const jargon = surface.innerText.match(/\b(?:RTS|Canvas|HUD|FPS|API|DPS|JSON|Morale|Spotlight|Buff|AI|Lv)\b/ig);
  if (jargon) flag('jargon',jargon);
  let min=Infinity, hits=0, checked=0, clipped=0, petals=0, nodes=0, coveredByLotus=0;
  const targets = surface.querySelectorAll('button:enabled,button[data-petal],summary,select:enabled,input:enabled,[role=button][tabindex]');
  for (const el of targets) {
    if (!el.checkVisibility({visibilityProperty:true}) || el.closest('[inert]')) continue;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const label = (el.getAttribute('aria-label') || el.innerText || el.className || el.tagName).trim().slice(0,26);
    const box = [b.x,b.y,b.width,b.height].map(round);
    let partial=false;
    for (let a=el.parentElement;a && a!==document.body;a=a.parentElement) {
      const r=a.getBoundingClientRect(), s=getComputedStyle(a);
      if ((/auto|scroll/.test(s.overflowX) && (b.left<r.left-.5 || b.right>r.right+.5)) ||
          (/auto|scroll/.test(s.overflowY) && (b.top<r.top-.5 || b.bottom>r.bottom+.5))) { partial=true; break; }
    }
    if (partial && !el.hasAttribute('data-petal')) { clipped++; continue; }
    const x=b.x+b.width/2,y=b.y+b.height/2;
    const target=document.elementFromPoint(x,y);
    if (el.matches('.rts-point') && target?.closest('.sect-lotus')) { coveredByLotus++; continue; }
    if (el.matches('.rts-point')) nodes++;
    if (el.hasAttribute('data-petal')) petals++;
    if (b.left<-.5 || b.top<-.5 || b.right>innerWidth+.5 || b.bottom>innerHeight+.5)
      flag('edge',[label,box]);
    min = Math.min(min,b.width,b.height);
    if (Math.min(b.width,b.height)<43.99) flag('small',[label,box]);
    checked++;
    if (el.contains(target)) hits++;
    else flag('covered',[label,box,target?.className?.toString().slice(0,46)]);
  }
  return {
    size:[innerWidth,innerHeight], power:root.dataset.inkPower, hits,checked, min:Number.isFinite(min)?round(min):null,
    ...(clipped && {clipped}), ...(nodes && {nodes}), ...(petals && {petals}), ...(coveredByLotus && {coveredByLotus}),
    ...(Object.keys(bad).length && {bad}),
  };
}

export async function attachObservers(io) {
  await io.page.evaluate(monitorInk);
  io.snap = async (id,ms=250) => {
    if (ms) await wait(ms);
    const photo = await io.photo(id);
    const layout = await io.page.evaluate(measure);
    const sample = {...photo,...layout};
    assert.deepEqual(sample.size,[io.info.width,io.info.height]);
    io.info.screens.push(sample);
    console.log(io.info.label,id,sample.bad || '');
    return sample;
  };
}

export async function paintSample(io,label) {
  const data = await io.page.evaluate(() => {
    const canvas = document.querySelector('.rts-stage > canvas:last-of-type');
    const b = canvas.getBoundingClientRect(), s = document.querySelector('.rts-sandbox');
    const {field,terrain,sprites,hidden} = window.__diorama;
    return {logical:[b.width,b.height],pixels:[canvas.width,canvas.height],dpr:devicePixelRatio,power:s.dataset.power,
      wall:Math.round(performance.now()),seconds:+s.dataset.battleTime,field,terrain,sprites,hidden};
  });
  io.step(label,data);
  const cap = {rich:2,eco:1.25,still:1}[data.power];
  assert.deepEqual(data.pixels,data.logical.map(v=>Math.round(v*Math.min(data.dpr,cap))));
  assert(data.logical[0]*data.logical[1] >= .92*io.info.width*io.info.height);
  return data;
}

// A full-bleed canvas is not proof that the HUD is compact. Give both
// estimates: permanent ink shapes and summed rectangular button hit areas.
// Screen-space shadow, tint washes, transient notes and hover tips are not
// opaque control bodies. The octagonal seal counts as a complete rectangle.
export async function coverage(io) {
  const sample=await io.page.evaluate(()=>{
    const box=el=>el.getBoundingClientRect();
    const area=b=>b.width*b.height;
    const sum=(selector,measure)=>[...document.querySelectorAll(selector)].reduce((n,el)=>n+measure(el),0);
    const button=el=>area(box(el));
    const disk=el=>{
      const b=box(el), css=getComputedStyle(el,'::before');
      const scale=new DOMMatrix(css.transform==='none'?undefined:css.transform);
      const w=b.width-parseFloat(css.left)-parseFloat(css.right);
      const h=b.height-parseFloat(css.top)-parseFloat(css.bottom);
      return Math.PI/4*(w*scale.a)*(h*scale.d);
    };
    const range=document.createRange();
    range.selectNodeContents(document.querySelector('.rts-faith'));
    const sample={
      ribbon:button(document.querySelector('.rts-ribbon')),
      nav:sum('.rts-nav button',disk),
      ratio:sum('.rts-ratios button',disk)+36, // small selected diamond
      skills:sum('.rts-skill button',el=>button(el)*(el.dataset.slot==='seal'?1:Math.PI/4)),
      faith:area(box(range)),
    };
    const controls=Object.values(sample).reduce((a,b)=>a+b,0);
    const touch=sum('.rts-header button,.rts-formation button,.rts-dock button',button);
    const total=innerWidth*innerHeight;
    const left=n=>Math.round((total-n)*10000/total)/100;
    return {total,inkPx:Math.round(controls),freePercent:left(controls),touchPx:Math.round(touch),
      outsideButtonPercent:left(touch),parts:Object.fromEntries(Object.entries(sample).map(([k,n])=>[k,Math.round(n)]))};
  });
  io.step('permanent-chrome',sample);
  assert(Object.values(sample.parts).every(n=>n>0));
  if(io.strict) assert(sample.inkPx<=sample.total*.08,'permanent controls exceed 8% of the field');
}

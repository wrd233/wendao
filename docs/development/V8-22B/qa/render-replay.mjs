// Generated evidence viewer. Do not import into the game. No fetch or browser storage.
import { readFile, writeFile } from 'node:fs/promises';
const [input,out]=process.argv.slice(2);
if(!input||!out||input===out)throw Error('node render-replay.mjs <joined.json> <new.html>');
const data=JSON.parse(await readFile(input,'utf8')).replay;
for(const k of ['ordinary','noThunder','oneThunder','nineThunder'])if(!data[k]?.result||!Array.isArray(data.tracks?.[k]))throw Error('bad joined trace');
const safe=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>候潮同敌复演 · V8-22B 实验证据</title>
<style>
:root{color-scheme:dark;--ink:#10171b;--bone:#eadfc9;--gold:#efc87d;--jade:#9cdaba;--muted:#b7ae9e}
*{box-sizing:border-box}body{background:var(--ink);color:var(--bone);font:16px/1.6 system-ui,sans-serif;margin:0}
main{max-width:1120px;margin:auto;padding:20px clamp(12px,4vw,40px) 38px}h1{font-size:clamp(24px,4vw,43px);margin:0}p{margin:7px 0 16px;color:var(--muted)}
ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px 16px;margin:0 0 20px}
li{border-bottom:1px solid #283333;padding:5px 0;min-width:0}li b{display:block;color:var(--gold)}li small{display:block}
select,button{font:inherit;min-height:44px;padding:4px 8px;color:inherit;border:1px solid #384747;border-radius:8px;background:#162127}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--gold)}
#bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#bar input{flex:1;min-width:120px;min-height:36px;accent-color:#e3bc74}output{font-variant-numeric:tabular-nums}
.stage{margin:16px 0;border:1px solid #283839;border-radius:10px}svg{display:block;width:100%;height:auto;background:linear-gradient(#151f24,#101719);border-radius:10px}
#note{min-height:2em;color:var(--jade)}#event{font-size:.94rem;overflow-wrap:anywhere}label{white-space:nowrap}
@media(max-width:510px){ul{grid-template-columns:repeat(2, minmax(0,1fr))}#bar input{min-width:68px}.stage{margin:10px 0}main{padding-top:12px}}
</style><main><h1>候潮 · 同一旧敌，四次复演</h1><p>桌面与手机均可查看。此页只读取真实引擎的封存轨迹，不执行战斗、不发奖，也不是游戏界面。四次复演使用同一份降阶试演状态和录入。</p>
<ul id="stats"></ul><div id="bar"><label for="choice">路线</label><select id="choice"></select><button id="prev">上一帧</button><button id="next">下一帧</button><label for="time">回放帧</label><input id="time" type="range" min="0" value="0"><output id="tick" for="time"></output></div>
<div class="stage"><svg viewBox="0 0 640 320" role="img" aria-label="同敌轨迹，仅绘制证据帧"><g id="graph"></g></svg></div>
<p id="note" aria-live="polite"></p><p id="event"></p><p>淡线：同一条轨道的计算几何。圆点：轨迹取样。敌身位置仅在该次真实记录含有坐标时显示，不内插未知位置。</p></main>
<script id="evidence" type="application/json">${safe}</script>
<script>
const s=JSON.parse(document.querySelector('#evidence').textContent);
const labels={ordinary:'未炼原局',noThunder:'不取雷 · 截锋',oneThunder:'一雷 · 回锋',nineThunder:'九雷 · 回锋'};
const why={'real-strike':'真实命中','broke-poise':'命中并破定','intercepted-locked-threat':'砍断已锁定威胁','native-回':'原局确有回锋','guard-threat':'侦测到来招','native-missed':'原招落空','target-died':'目标先亡','left-impact-area':'目标离开命中范围','arena-closed':'战已结束','in-transit':'飞行途中','discharged':'已消散','no-flight':'没有放出'};
const phase={launch:'发起',pass:'经过',hit:'命中',miss:'落空',end:'消散'};
const $=x=>document.querySelector(x),list=$('#stats'),choice=$('#choice'), time=$('#time'), plot=$('#graph');
for(const [k,name] of Object.entries(labels)){
 const r=s[k],li=document.createElement('li'), b=document.createElement('b'),small=document.createElement('small'),option=document.createElement('option');
 b.textContent=name;small.textContent=(r.result.won?'获胜':'败退')+' · '+r.result.ticks+' 帧 · 余血 '+Math.round(r.result.hp*100)/100;li.append(b,small);list.append(li);option.value=k;option.textContent=name;choice.append(option);
}
const push=(tag,attrs)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);plot.append(el);return el;};
const x=p=>320+32*p.x, y=p=>160+32*p.y;
const pos=p=>[x(p),y(p)].join(' ');
function view(){
 const key=choice.value, tr=s.tracks[key], r=s[key], limit=r.result.ticks;
 time.max=limit;
 const t=Math.min(limit,Math.max(0,Number(time.value)||0));time.value=t;
 $('#tick').textContent=t+' / '+limit;plot.replaceChildren();
 for(let i=0;i<=640;i+=32)push('path',{d:'M'+i+' 0V320',stroke:'#263136','stroke-width':'.65'});
 for(let i=0;i<=320;i+=32)push('path',{d:'M0 '+i+'H640',stroke:'#263136','stroke-width':'.65'});
 const near=tr.filter(e=>e.tick<=t&&e.tick>=t-25);
 for(const p of near){
  const stroke=p.mechanism.includes('雷')?'#83d4fe':'#a0e0b5', opacity=p.tick===t?1:.30;
  push('path',{d:'M'+pos(p.from)+' Q'+pos(p.via)+' '+pos(p.to),fill:'none',stroke,opacity,'stroke-width':2.5});
  push('circle',{cx:x(p.at),cy:y(p.at),r:p.phase==='hit'?8:4,fill:stroke,opacity});
  if(p.enemyAt)push('circle',{cx:x(p.enemyAt),cy:y(p.enemyAt),r:10,fill:'none',stroke:'#f59986',opacity});
 }
 const newest=tr.filter(e=>e.tick<=t).at(-1);
 const log=s.nativeLogs[key].filter(e=>e.tick<=t).at(-1);
 if(!newest&&log&&Number.isFinite(log.x)&&Number.isFinite(log.y))push('circle',{cx:x(log),cy:y(log),r:6,fill:'#efc87d'});
 $('#note').textContent=newest?newest.tick+' 帧 · '+phase[newest.phase]+' · '+newest.mechanism:
   log?log.tick+' 帧 · 原局 '+(log.description||log.kind):'未到第一条攻击记录。';
 $('#event').textContent=newest?((why[newest.why]||newest.why)+' · '+(newest.target?'目标编号 '+newest.target:'无有效目标')+(newest.amount?' · 伤害 '+newest.amount:'')):
   '底层败退也如实展示。不同路线可能改变战果，但不改变敌人和输入。';
}
function marks(){const k=choice.value;return [...new Set([0,...s.tracks[k].map(e=>e.tick),...s.nativeLogs[k].map(e=>e.tick),s[k].result.ticks])].sort((a,b)=>a-b)}
$('#next').onclick=()=>{time.value=marks().find(t=>t>Number(time.value))??time.max;view()};
$('#prev').onclick=()=>{time.value=marks().findLast(t=>t<Number(time.value))??0;view()};
time.oninput=view;choice.onchange=()=>{time.value=s.tracks[choice.value].find(e=>e.phase==='hit')?.tick??0;view()};
choice.value='oneThunder';choice.onchange();
</script></html>`;
await writeFile(out,html,{flag:'wx'});

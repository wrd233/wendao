// Node generator for a single file:// document. No fetch or runtime package in the browser.
// The three research model imports calculate every exported response; never fit a curve from screenshots.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { GRAND_DOMAINS_COUNT, STAGES_PER_DOMAIN, MORTAL_GRAND_CAP, toGrandStageRef } from '../../../src/data/grandTowerContract'
import { domainBudget } from '../../../src/engine/domainBudget'
import { enhanceMultiplierFor, MAX_LIFTED_ENHANCE } from '../../../src/engine/natalCraft/growth/training'
import { buildCurveModel, curveGrid } from './models/curve'
import { buildCurveV13 } from './models/w1-a-baseline'
import { weaponMultiplier } from './models/weapon'
import { quoteMultiplier } from './models/multipliers'

const HTML = resolve('docs/design/14g3/wendao-macro-sandbox.html')
const snap = (v:number,d=7) => Number(v.toPrecision(d))
const stableSource = '14891402409462bacffde61cc5507634e59dd128'
const read = (path:string) => JSON.parse(readFileSync(path,'utf8'))
const slopes=[...curveGrid.domainSlope], walls=[...curveGrid.hardWall], blend=[0,.25,.5,.65,.85,1]
function dataset(){
 const axes=slopes.flatMap(domainSlope=>walls.map(hardWall=>({domainSlope,hardWall})))
 const baseline=buildCurveV13()
 const models=axes.map(p=>buildCurveModel(p,baseline))
 const def=models[4]
 if(def.length!==800 || def[0].stage!==1 || def[799].stage!==800) throw Error('need 800 ordered stages')
 const root='docs/design/14g3/'
 const seals=read(root+'data/w2-d-lifecycle.json')
 if(!Array.isArray(seals.sandbox) || !seals.sandbox.length) throw Error('missing lifecycle sandbox scenarios')
 const life=seals.sandbox
 const lineage=execFileSync('git',['rev-parse','HEAD:src'],{encoding:'utf8'}).trim()
 if(lineage!==seals.sourceTree)throw Error('lifecycle output from different source tree: rerun W2-D before this generator')
 const half=[.75,1,1.25], cols=[0,.25,.5,1,2,4,8,16], modes=['V13 旁路池','I · 加算与有限条件','II · 分源包络']
 const heat={modes,columns:cols.map(String),strengthLabels:half.map(h=>'×'+h),grids:
  modes.map((_,m)=>half.map(h=>Array.from({length:GRAND_DOMAINS_COUNT},(_,i)=>cols.map(x=>{
   const value=(a:number)=>m===0?domainBudget(i+1,.12,(.30+a)/h,0).spread:
    quoteMultiplier(m===1?'I':'II',i+1,{primary:.12,weapon:.30,optional:[0,a,0,0],condition:0,ehp:0},{halfScale:h}).spread
   return snap(value(x+.25)/value(x)-1)
  })))),explanation:[
  'V13 原函数固定主修 0.12、旁路 X=0.30+x；以 X/h 调用等价于把 K 乘 h。仅 h=1 是源码规则，其余是敏感性假设。',
  'I：固定主印 0.12、主兵 0.30；四旁路为 [0,x,0,0]，条件与额外 EHP 为零。每格在域入口再加修行旁路 0.25，读取正式纯函数。',
  'II：输入、采样位置与增量和 I 相同；按固定来源族计价。不将它与真实可购买装备的一笔增伤画等号。'
 ]}
 const lifeScales=[...new Set<number>(life.filter((r:any)=>r.mode==='v15').map((r:any)=>r.smoothScale))].sort((a,b)=>a-b)
 if(!lifeScales.length)throw Error('no V15 lifecycle scale')
 const levels=Array.from({length:MAX_LIFTED_ENHANCE+1},(_,n)=>n)
 return {
  sha:stableSource,tree:lineage,domains:GRAND_DOMAINS_COUNT,perDomain:STAGES_PER_DOMAIN,mortalCap:MORTAL_GRAND_CAP,
  parameters:{slopes,walls,blend},life,lifeScales,profiles:seals.profiles,heat,
  failurePreview:Object.entries(seals.failures).map(([id,r]:[string,any])=>({id,profile:r.profile,seed:r.seed,reason:r.terminal.reason,stage:r.terminal.stage,day:r.terminal.day,fullStarsDay:r.terminal.fullStarsDay})),
  dataColumns:['stage','baselineEntrySeconds','baselineHp','baselineAttack','stonesPerMin','role'],
  base:def.map(r=>[r.stage,snap(r.baselineEntrySeconds),snap(r.baselineHp),snap(r.baselineAttack),snap(r.stonesPerMin),toGrandStageRef(r.stage).role]),
  // Both curves use the same row's entry probe; values are rounded only for embedded plotting.
  curve:models.map(rows=>rows.map(r=>snap(r.candidateEntrySeconds))),
  hp:models.map(rows=>rows.map(r=>snap(r.candidateHp))),
  weapon:{base:levels.map(x=>snap(enhanceMultiplierFor(x),9)),candidate:blend.map(b=>levels.map(x=>snap(weaponMultiplier(x,b),9)))},
 }
}

function client(){
 const D = JSON.parse(document.getElementById('model-data')!.textContent!)
 const $ = (k:string)=>document.getElementById(k)!
 const el=(k:string)=>$(k) as HTMLInputElement
 const set=(k:string,x:any)=>{$(k).textContent=String(x)}
 const num=(n:any,p=2)=>n===null||n===undefined||!Number.isFinite(Number(n))?'—':new Intl.NumberFormat('zh-CN',{maximumFractionDigits:p}).format(n)
 const compact=(v:number)=>Math.abs(v)>=1e6?v.toExponential(2):num(v,2)
 const percent=(n:number)=> (n>=0?'+':'')+num(100*n,2)+'%'
 const esc=(x:any)=>String(x??'—').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!))
 const opts=(id:string, pairs:any[][])=>{$(id).innerHTML=pairs.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('')}
 const role:any={blitz:'平推',formation:'阵战',elite:'精英',anomaly:'异象',miniboss:'小头目',hardwall:'硬墙',domain_boss:'镇域妖王'}
 const prof:any={low:'低频',regular:'常规',specialist:'专精'}
 const pct=(v:number)=>num(v*100,1)+'%'
 const span=(n:number)=> n===0?[1,D.mortalCap]:n===-1?[D.mortalCap+1,D.base.length]:[(n-1)*D.perDomain+1,n*D.perDomain]
 const x0=58,y0=16,W=860,H=210,pw=778,ph=154
 // SVG text and tables provide accessible alternatives to colors. Lines share an axis.
 function plot(id:string,a:number[],b:number[],low:number,high:number,focus:number,unit:string,log:boolean,pin?:number){
   const cv=(v:number)=>log?Math.log10(Math.max(v,1e-6)):v
   const va=a.map(cv),vb=b.map(cv)
   const ymin=Math.min(...va,...vb), ymax=Math.max(...va,...vb)
   const range=(ymax-ymin)||1, x=(n:number)=>x0+pw*(n-low)/Math.max(1,high-low)
   const y=(v:number)=>y0+ph-ph*(v-ymin)/range
   const points=(vs:number[])=>vs.map((v,i)=>x(low+i).toFixed(2)+','+y(v).toFixed(2)).join(' ')
   const h=[] as string[]
   h.push('<title>'+esc(unit)+'，蓝灰实线为 V13，褐金虚线为当前候选</title>')
   for(let k=0;k<4;k++){const z=ymin+range*k/3, yy=y(z), val=log?10**z:z;h.push('<line class="gridline" x1="'+x0+'" x2="'+(x0+pw)+'" y1="'+yy+'" y2="'+yy+'"/><text x="'+(x0-9)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(compact(val))+'</text>')}
   const ticks=[low,...(high-low===D.mortalCap-1?Array.from({length:D.domains},(_,i)=>(i+1)*D.perDomain):Array.from({length:4},(_,i)=>Math.round(low+(high-low)*(i+1)/4)))]
   for(const t of [...new Set(ticks)]) h.push('<text x="'+x(t)+'" y="'+(y0+ph+22)+'" text-anchor="middle">'+t+'</text>')
   h.push('<polyline class="baseline" points="'+points(va)+'"/><polyline class="candidate" points="'+points(vb)+'"/>')
   if(pin!==undefined&&pin>=low&&pin<=high) h.push('<path class="capline" d="M'+x(pin)+' '+y0+'v'+ph+'"/>')
   h.push('<path class="focusline" d="M'+x(focus)+' '+y0+'v'+ph+'"/><circle class="dot" r="4" cx="'+x(focus)+'" cy="'+y(vb[focus-low])+'"/>')
   $(id).innerHTML=h.join('')
   $(id).setAttribute('viewBox','0 0 '+W+' '+H)
 }
 function cf(){
   const scope=Number(el('scope').value), [l,h]=span(scope)
   const stageControl=el('stage')
   stageControl.min=String(l);stageControl.max=String(h)
   const stage=Math.min(h,Math.max(l,+stageControl.value));stageControl.value=String(stage)
   const s=+el('slope').value,w=+el('wall').value
   const b=D.base[stage-1],series=D.curve[s*D.parameters.walls.length+w]
   const R=toLocaleStage(stage),delta=series[stage-1]/b[1]-1
   set('slope-v',num(D.parameters.slopes[s],2)+'×');set('wall-v',num(D.parameters.walls[w],2)+'×')
   set('stage-v',R+' · '+role[b[5]]);set('times',num(b[1])+' → '+num(series[stage-1])+' 秒')
   set('time-change',percent(delta));set('health',compact(b[2])+' → '+compact(D.hp[s*D.parameters.walls.length+w][stage-1]));set('stones',compact(b[4])+' / 分')
   plot('curve-chart',D.base.slice(l-1,h).map((x:any[])=>x[1]),series.slice(l-1,h),l,h,stage,'入口等效秒',true)
   $('curve-note').textContent='显示 '+l+'–'+h+' 关；V13 单体参考敌方 ATK '+compact(b[3])+'。理想入口秒数不是实战；深渊若敌我按已获仙阶同步换算单位，绝对 HP 下降不等于难度同比下降。'
   $('curve-table').innerHTML=[...new Set([l,Math.max(l,stage-1),stage,Math.min(stage+1,h),h])].sort((a,b)=>a-b).map(i=>'<tr><th>'+toLocaleStage(i)+'</th><td>'+role[D.base[i-1][5]]+'</td><td>'+num(D.base[i-1][1])+'</td><td>'+num(series[i-1])+'</td><td>'+percent(series[i-1]/D.base[i-1][1]-1)+'</td></tr>').join('')
 }
 function toLocaleStage(stage:number){return Math.floor((stage-1)/D.perDomain)+1+'-'+((stage-1)%D.perDomain+1)+'（'+stage+'）'}
 function weap(){
   const i=+el('blend').value,lv=+el('level').value,b=D.weapon.base,c=D.weapon.candidate[i]
   set('blend-v',pct(D.parameters.blend[i]));set('level-v','Lv.'+lv)
   const gain=(r:number[],n:number)=>n<=0?0:100*(r[n]/r[n-1]-1)
   const lo=Math.max(1,lv-20),hi=Math.min(b.length-1,lv+20)
   const window=(r:number[])=>Array.from({length:hi-lo+1},(_,j)=>gain(r,lo+j))
   plot('weapon-chart',window(b),window(c),lo,hi,lv,'升级局部边际 %',false,200)
   set('weapon-number',num(b[lv],5)+' → '+num(c[lv],5)+'×')
   set('weapon-gain',num(gain(b,lv),3)+'% → '+num(gain(c,lv),3)+'%')
   set('weapon-delta',percent(c[lv]/b[lv]-1))
 }
 function thermal(){
   const H=D.heat,m=+el('arch').value,a=+el('intensity').value,z=+el('therm-domain').value-1,cells=H.grids[m][a]
   set('intensity-v',H.strengthLabels[a]);set('heat-name',H.modes[m]);set('therm-domain-v','第 '+(z+1)+' 域')
   const A=(v:number)=>v===0?'zero':v<0?'negative':v<.005?'p1':v<.015?'p2':v<.03?'p3':'p4'
   $('hot-cols').innerHTML='<th scope="col">关域</th>'+H.columns.map((x:string)=>'<th>'+esc(x)+'</th>').join('')
   $('hot-rows').innerHTML=cells.map((row:number[],j:number)=>'<tr class="'+(j===z?'selected':'')+'"><th scope="row">'+(j+1)+'</th>'+row.map((v:number)=>'<td class="'+A(v)+'">'+percent(v)+'</td>').join('')+'</tr>').join('')
   set('therm-note',H.explanation[m])
   set('heat-focus','第 '+(z+1)+' 域 · '+cells[z].map((v:number,i:number)=>H.columns[i]+' '+percent(v)).join(' ／ '))
 }
 function timeline(){
   const profile=el('profile').value, scale=+el('mirror').value
   const seeds=D.life.filter((r:any)=>r.profile===profile && r.mode==='v13').map((r:any)=>r.seed)
   const seed=seeds[0]
   const b=D.life.find((r:any)=>r.profile===profile&&r.seed===seed&&r.mode==='v13'), c=D.life.find((r:any)=>r.profile===profile&&r.seed===seed&&r.mode==='v15'&&r.smoothScale===D.lifeScales[scale])
   set('mirror-v',num(D.lifeScales[scale],2)+'×');set('life-profile',prof[profile]+' · '+num(D.profiles[profile].activeMinutes)+' 分钟/日 · 种子 '+seed)
   if(!b||!c){set('life-status','该配对无观测；不插值、不跨种子借数。');$('timeline').innerHTML='';$('life-table').innerHTML='';return}
   const end=Math.max(1,...[b,c].flatMap(r=>r.lives.map((l:any)=>l.elapsedDays)).filter(Number.isFinite))
   $('timeline').innerHTML=[b,c].map((r:any)=>{let prev=0;const bars=r.lives.map((l:any,j:number)=>{const t=l.elapsedDays;if(!Number.isFinite(t))return '';const dur=Math.max(0,t-prev);prev=t;return '<span class="band b'+j+'" style="width:'+((dur/end)*100)+'%" title="第 '+l.life+' 世：累计 '+num(t)+' 日；该世 '+num(dur)+' 日"><span>'+l.life+'</span></span>'}).join('');return '<div class="time-row"><b>'+esc(r.mode.toUpperCase())+'</b><div class="lane">'+bars+'</div></div>'}).join('')
   set('axis-days','两行共用 '+num(end)+' 自然日横轴；数字为世次。')
   const range=[...new Set([...b.lives,...c.lives].map(l=>l.life))].sort((x,y)=>x-y)
   $('life-table').innerHTML=range.map(l=>{const q=b.lives.find((e:any)=>e.life===l),p=c.lives.find((e:any)=>e.life===l);const show=(x:any,k:string)=>num(x?.[k],2);return '<tr><th>第 '+l+' 世</th><td>'+show(q,'catchupMinutes')+' / '+show(p,'catchupMinutes')+'</td><td>'+show(q,'exploreMinutes')+' / '+show(p,'exploreMinutes')+'</td><td>'+show(q,'elapsedDays')+' / '+show(p,'elapsedDays')+'</td><td>'+show(q,'ownedCount')+' / '+show(p,'ownedCount')+'</td></tr>'}).join('')
   const milestones=(r:any)=>'第 1 分钟 '+num(r.atMinute?.stage,0)+' 关；第 30 次会话末 '+num(r.day30?.life,0)+' 世 / '+num(r.day30?.stage,0)+' 关；'
   const term=(t:any)=>'结束 '+num(t.day)+' 日 / '+esc(t.reason)+'；飞升日 '+num(t.ascendedDay)+'；深渊关 '+num(t.abyssStage,0)+'；九件齐集日 '+num(t.fullNineDay)+'；全满星日 '+num(t.fullStarsDay)
   $('life-status').innerHTML='<b>V13</b> '+milestones(b)+term(b.terminal)+'<br><b>候选</b> '+milestones(c)+term(c.terminal)
 }
 opts('scope',[[0,'凡间全览 · 1–600'],[-1,'深渊全览 · 601–800'],...Array.from({length:16},(_,i)=>[i+1,'第 '+(i+1)+' 域 · '+(i*50+1)+'–'+((i+1)*50)])])
 opts('arch',D.heat.modes.map((m:string,i:number)=>[i,m]));opts('profile',Object.entries(prof))
 el('profile').value='regular';el('level').max=String(D.weapon.base.length-1);el('intensity').max=String(D.heat.strengthLabels.length-1)
 el('mirror').max=String(D.lifeScales.length-1)
 set('sha',D.sha);set('tree',D.tree)
 const events=(ids:string[],fn:()=>void)=>ids.forEach(id=>$(id).addEventListener('input',fn))
 events(['scope','stage','slope','wall'],cf);events(['arch','intensity','therm-domain'],thermal);events(['level','blend'],weap);events(['profile','mirror'],timeline)
 function reset(){el('scope').value='0';el('stage').min='1';el('stage').max=String(D.mortalCap);el('stage').value='150';el('slope').value='1';el('wall').value='1';el('arch').value='1';el('intensity').value='1';el('therm-domain').value='4';el('level').value='40';el('blend').value='3';el('profile').value='regular';el('mirror').value=String(Math.max(0,D.lifeScales.indexOf(.5)));cf();thermal();weap();timeline()}
 $('reset').addEventListener('click',reset)
 $('curve-chart').addEventListener('click',e=>{const rect=$('curve-chart').getBoundingClientRect(),rel=Math.max(0,Math.min(1,(((e as MouseEvent).clientX-rect.left)*W/rect.width-x0)/pw));const [l,h]=span(+el('scope').value);el('stage').value=String(Math.round(l+rel*(h-l)));cf()})
 const failureNames:any={unfunded:'零破条／晶不足',noDps:'输出不足',noMirrorProof:'照镜未证',noGuards:'无护法'}
 $('fail-table').innerHTML=D.failurePreview.map((r:any)=>'<tr><th>'+esc(failureNames[r.id]??r.id)+'</th><td>'+esc(r.reason)+'</td><td>'+num(r.stage,0)+'</td><td>'+num(r.fullStarsDay)+'</td></tr>').join('')
 reset()
 document.documentElement.dataset.ready='1'
}

const css=`
:root{color-scheme:light;--paper:#f5f1e6;--card:#fffcf2;--ink:#1e302d;--muted:#52605c;--teal:#285e5a;--gold:#96601f;--line:#c8c8b5;--chip:#e8ebdc;font-family:system-ui,"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);line-height:1.65}main{max-width:1060px;margin:auto;padding:0 22px 4rem}header{background:#173b37;color:#f7f5e9;border-top:5px solid #bb8b47}header .inner{max-width:1060px;margin:auto;padding:32px 22px 29px}
header small,.eyebrow{letter-spacing:.14em;font-weight:700;font-size:.73rem}h1,h2,h3{font-family:Georgia,"Noto Serif SC","Songti SC",serif;line-height:1.25}h1{font-size:clamp(1.65rem,4vw,2.6rem);margin:.35em 0 .18em}header p{max-width:76ch;margin:.25rem 0 0;color:#d4ded6}
nav{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin:19px 0}nav a,button,select{font:inherit;color:var(--ink);border:1px solid var(--line);border-radius:5px;padding:.35rem .7rem;background:var(--card);text-decoration:none}button{cursor:pointer}nav a:hover,button:hover{background:#eceddf}button{margin-left:auto}section{background:var(--card);border:1px solid var(--line);border-radius:10px;margin:18px 0;padding:22px;scroll-margin:12px}h2{margin:.15em 0 .42em;font-size:1.45rem}.eyebrow{color:var(--teal)}h3{font-size:1.05rem;margin:1rem 0 .25rem}p{margin:.4rem 0 .65rem}.hint,small,summary,.legend,.axis{font-size:.87rem;color:var(--muted)}.row,.metrics{display:grid;gap:.8rem;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));align-items:end}
.control{display:flex;flex-direction:column;gap:.2rem}.control>.top{display:flex;justify-content:space-between;gap:10px;font-weight:600;font-size:.87rem}.control output{font-family:ui-monospace,monospace;color:var(--teal);text-align:right}input[type=range]{width:100%;accent-color:var(--teal);margin:.5rem 0}.metrics{margin:1rem 0;align-items:stretch}.metric{padding:.6rem .8rem;background:#f0f0e3;border-left:3px solid #779082;border-radius:0 4px 4px 0}.metric span{display:block;color:var(--muted);font-size:.76rem}.metric b{font-variant-numeric:tabular-nums;color:#1b4945;overflow-wrap:anywhere}.legend{display:flex;gap:1rem;align-items:center;flex-wrap:wrap}.key{display:inline-block;width:22px;height:0;vertical-align:middle;border-top:2px solid #496663;margin-right:5px}.key.alt{border-top:3px dashed #a36a26}svg.chart{display:block;width:100%;height:auto;background:#f7f7ee;margin:.65rem 0;border-radius:5px;max-height:270px}svg text{font:12px system-ui;fill:#525d57}.gridline{stroke:#d3d5c6;stroke-dasharray:2,4}.baseline{fill:none;stroke:#526e68;stroke-width:1.65}.candidate{fill:none;stroke:#965b17;stroke-width:2;stroke-dasharray:4,2}.focusline{stroke:#aa5043;stroke-width:1}.capline{stroke:#783c42;stroke-dasharray:3 3}.dot{fill:#aa5043}details{margin-top:.5rem}summary{cursor:pointer;font-weight:650}table{width:100%;border-collapse:collapse;font-size:.85rem;font-variant-numeric:tabular-nums}th,td{border-bottom:1px solid #dbddcd;padding:.35rem;text-align:right}th:first-child,td:first-child{text-align:left}caption{text-align:left;color:var(--muted);padding:.5rem 0}
.scroll{overflow-x:auto;max-width:100%}.heat{min-width:575px}th{font-weight:600}.heat td,.heat th{border:2px solid var(--card);text-align:center}.heat .selected th{outline:2px solid #897356;outline-offset:-3px}.zero{background:#e8e7df}.negative{background:#f4c3af}.p1{background:#e2ebdc}.p2{background:#ccddd0}.p3{background:#aecdc0}.p4{background:#85afa2}.legend kbd{font:inherit;padding:.05rem .35rem;border-radius:3px}
.timeline{margin:1rem 0 .3rem}.time-row{display:grid;grid-template-columns:56px 1fr;gap:.4rem;margin:.4rem 0;align-items:center}.time-row b{font-size:.8rem}.lane{height:32px;border:1px solid #b8c0af;background:#e9e9dc;display:flex}.band{display:block;overflow:hidden;text-align:center;white-space:nowrap;border-right:1px solid #faf9ef;line-height:30px;font-weight:700;font-size:.8rem}.b0{background:#c0d1b6}.b1{background:#8db8a2}.b2{background:#aac3ce}.b3{background:#cfb488}.b4{background:#c99d88}.terminal{border-left:3px solid var(--gold);padding:.5rem .7rem;background:#f1ead7;font-size:.87rem}code{word-break:break-all;font-size:.82rem}.note{border:1px solid #bebcaa;background:#f6f1de;padding:.7rem .9rem;border-radius:6px;font-size:.9rem}a{color:var(--teal)}:focus-visible{outline:3px solid #a26527;outline-offset:2px}footer{font-size:.83rem;color:var(--muted)}@media(max-width:640px){main,header .inner{padding-left:12px;padding-right:12px}section{padding:14px}.row,.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.control:first-child:last-child{grid-column:1/-1}.control>.top{display:block}.control output{display:block;text-align:left}.metric{padding:.45rem}.legend{gap:.45rem}button{margin-left:0}th,td{padding:.22rem}.heat{min-width:530px}.time-row{grid-template-columns:42px 1fr}nav{gap:.35rem}nav a,button{font-size:.8rem}.chart{min-height:125px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`
const control=(id:string,label:string,min:number,max:number,value:number)=>`<label class="control" for="${id}"><span class="top">${label}<output id="${id}-v" for="${id}"></output></span><input id="${id}" type="range" min="${min}" max="${max}" value="${value}" step="1"></label>`
const sel=(id:string,label:string)=>`<label class="control" for="${id}"><span class="top">${label}</span><select id="${id}"></select></label>`
const metric=(id:string,caption:string)=>`<div class="metric"><span>${caption}</span><b id="${id}">—</b></div>`
const legend='<div class="legend"><span><i class="key"></i> V13 实测函数</span><span><i class="key alt"></i> 候选模型</span></div>'
function makeHtml(data:ReturnType<typeof dataset>){
 return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><title>问鼎长生录 · 宏观数值实验室</title><style>${css}</style></head><body>
<header><div class="inner"><small>问鼎长生录　/　14G3 · DOT C　/　离线研究卷</small><h1>宏观数值实验室</h1><p>先看一关的墙，再看一次投入的边际，最后把每一世的时间账对齐。所有图表在本文件内运行，不连接游戏、不读取存档。</p></div></header>
<main><nav aria-label="研究分区"><a href="#stages">关卡曲线</a><a href="#budget">乘区热图</a><a href="#weapon">主兵阶跃</a><a href="#lives">轮回时间轴</a><button id="reset" type="button">重置参数</button></nav>
<noscript><p class="note">浏览器未启用本地 JavaScript。源码、候选公式和静态证据仍可在同目录的报告中查阅。</p></noscript>
<p class="note"><b>如何解读：</b>本卷并排展示四个可独立证伪的实验。每枚滑杆只改变所在区的输入；其余参数保持不变。不能把各图的增幅再相乘。超时不等于失败概率，模型分钟也不是玩家实测留存。</p>
<section id="stages"><div class="eyebrow">01 / 关卡 · 域内与深渊</div><h2>同一入口预算，要多打多久？</h2><p>比较 12 个凡间域和 601–800 关。纵轴使用对数尺度，显示每关理想入口秒数，不把真实战斗的走位、召唤与超时掩入平均。</p>
<div class="row">${sel('scope','观察范围')}${control('slope','域内斜率',0,2,1)}${control('wall','硬墙权重',0,2,1)}</div>
${legend}<svg class="chart" id="curve-chart" role="img" aria-label="V13 与候选入口等效秒数曲线"></svg>${control('stage','定位关卡 · 可点曲线',1,data.mortalCap,150)}
<div class="metrics">${metric('times','同关入口等效时间')}${metric('time-change','候选相对 V13')}${metric('health','敌方 HP：基线 → 候选')}${metric('stones','V13 基础灵石')}</div><p class="hint" id="curve-note"></p>
<details><summary>邻关取样表（同一对照）</summary><div class="scroll"><table><thead><tr><th>域-关</th><th>战型</th><th>基线秒</th><th>候选秒</th><th>相对差</th></tr></thead><tbody id="curve-table"></tbody></table></div></details></section>
<section id="budget"><div class="eyebrow">02 / 乘区 · 只动一个来源</div><h2>再投一点，还剩多少可见增益？</h2><p>每格只增加 0.25 单位投入，记为 <code>新 spread / 旧 spread − 1</code>。横列是加点前的修行投入 x，纵行是所在域的入口。<b>不是</b>英雄等级或等价灵石。</p><p class="note">I 仅供 A+B 合拢后影子报价；II 是比较分散与专精的对照。热图是无迁移凭证的裸报价，不会替旧档兑现保值。历史权益不能跨模式搬到新高，已达硬上限时也不承诺再投必涨。</p>
<div class="row">${sel('arch','计价架构')}${control('intensity','半饱和尺度 h',0,2,1)}${control('therm-domain','高亮域',1,data.domains,4)}</div><h3 id="heat-name"></h3><p id="therm-note" class="hint"></p><div class="legend"><span>色阶（增益）</span><kbd class="negative">&lt;0</kbd><kbd class="zero">0</kbd><kbd class="p1">0–0.5%</kbd><kbd class="p2">0.5–1.5%</kbd><kbd class="p3">1.5–3%</kbd><kbd class="p4">≥3%</kbd></div>
<div class="scroll" tabindex="0" role="region" aria-label="可横向滚动的乘区边际热图"><table class="heat"><caption>域入口 × 追加投入前的 x</caption><thead><tr id="hot-cols"></tr></thead><tbody id="hot-rows"></tbody></table></div><p id="heat-focus" class="hint"></p></section>
<section id="weapon"><div class="eyebrow">03 / 主兵 · 同级资产</div><h2>把十级脉冲挪回段内，谁得谁失？</h2><p>纵轴以百分比显示每升一级的主兵函数相对增量。聚焦点左右各取至多 20 级；虚线标出候选。200 以上保留源曲线，不代表所有存档都可购买。</p><div class="row">${control('blend','阶跃平滑份额',0,data.parameters.blend.length-1,3)}${control('level','原件当前等级',1,data.weapon.base.length-1,40)}</div>${legend}<svg class="chart" id="weapon-chart" role="img" aria-label="主兵逐级边际曲线"></svg>
<div class="metrics">${metric('weapon-number','当前级：主兵函数倍率')}${metric('weapon-gain','购买本级：局部相对增幅')}${metric('weapon-delta','同级原件：候选相对基线')}</div><p class="hint">“原件更强”仍需经当前星级和境界报价、主干归属、同敌同阵结算验证。此图不是报价器。</p></section>
<section id="lives"><div class="eyebrow">04 / 生命周期 · 先追平，再新高</div><h2>同一个种子，比较两条人生时间账</h2><p>前五世按累计自然日共用横轴；下表单列前台追平与新高探索分钟，等待与战斗不混加。深渊关记录已交付的目标；若随后返凡收集，当前关可归零，不抹去已达记录。模型按条件战胜，不证明自然胜率。默认 .5 是先行对照窗口，阈值只缩短有凭据的历史段；不是已上线默认值。没等到的终点留空，不用跨种子样本补齐。</p>
<div class="row">${sel('profile','固定策略画像')}${control('mirror','候选旧域缓退窗口',0,data.lifeScales.length-1,1)}</div><p id="life-profile" class="hint"></p>
<div id="timeline" class="timeline" role="img" aria-label="V13 与候选五世累计自然日时间线"></div><div id="axis-days" class="axis"></div>
<div class="scroll"><table><caption>每格顺序：V13 / 候选。“—”表示缺失或未达。</caption><thead><tr><th>世次</th><th>追平 / 分</th><th>新高 / 分</th><th>累计日</th><th>神器件数</th></tr></thead><tbody id="life-table"></tbody></table></div><p id="life-status" class="terminal"></p><details id="negative-life"><summary>四个真实模型反例：不发奖、不补上界、不虚构满星日</summary><div class="scroll"><table><thead><tr><th>条件</th><th>终止原因</th><th>当前关</th><th>满星日</th></tr></thead><tbody id="fail-table"></tbody></table></div></details></section>
<footer><p><b>固定基线与验收边界</b><br>立项基线 <code id="sha"></code><br>本次导入源码树 <code id="tree"></code></p><p>数据来自 W2-A/B/C/D 真实候选函数或同种子输出，基线直接读取 V13 源码。预计算离散档位，不在缺测点插值；圆整仅用于绘图。换 SHA 后重新构建本页，比较两版收入、耗时与不可达原因。</p></footer>
</main><script id="model-data" type="application/json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script><script>(${client.toString()})();</script></body></html>\n`
}

function validate(d:ReturnType<typeof dataset>) {
 const bad=(why:string)=>{throw new Error('W2-E invalid data: '+why)}
 if(d.curve.length!==9||d.curve.some(s=>s.length!==d.base.length||s.some(x=>!Number.isFinite(x)||x<=0))) bad('curve sweep')
 if(d.base.some((r,i)=>r[0]!==i+1 || !Number.isFinite(r[1]))) bad('baseline extent')
 if(new Set(d.curve.map(v=>JSON.stringify(v))).size!==9) bad('slope/wall did not produce nine distinct interventions')
 if(d.hp.length!==9||d.hp.some(s=>s.length!==d.base.length||s.some(x=>!Number.isFinite(x)||x<=0)))bad('HP sweep')
 if(d.weapon.candidate[0].some((n,i)=>Math.abs(n-d.weapon.base[i])>1e-7)) bad('share zero disagrees with imported V13')
 if(d.heat.grids.some(sets=>sets.some(g=>g.length!==d.domains||g.some(row=>row.some(v=>!Number.isFinite(v)))))) bad('heat dimensions')
 for(const profile of ['low','regular','specialist']){
  const b=d.life.find((r:any)=>r.profile===profile&&r.mode==='v13')
  if(!b)bad('no V13 profile '+profile)
  for(const scale of d.lifeScales){
   const c=d.life.find((r:any)=>r.profile===profile&&r.mode==='v15'&&r.smoothScale===scale&&r.seed===b.seed)
   if(!c||!Array.isArray(c.lives)||!c.terminal)bad('missing paired lifecycle '+profile+'/'+scale)
   for(const r of [b,c]){let prev=0;for(const life of r.lives){if(life.elapsedDays!==null&&(!Number.isFinite(life.elapsedDays)||life.elapsedDays<prev))bad('unordered days');prev=life.elapsedDays??prev}}
  }
 }
}

// Optional device check uses the repository's existing Playwright and a local Chromium binary.
// Browser binary is a QA prerequisite only, not part of HTML generation or execution.
async function browserQA() {
 const req=createRequire(resolve('package.json')), {chromium}=req('playwright')
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  args:['--disable-gpu','--no-zygote','--disable-dev-shm-usage','--disable-background-networking']})
 const reports=[]
 try {
 for (const width of [1280,390]) {
  const context=await browser.newContext({viewport:{width,height:width===390?844:800},offline:true})
  const page=await context.newPage();const failures:string[]=[],net:string[]=[]
  const check=(b:any,s:string)=>{if(!b)throw new Error('browser '+width+': '+s)}
  page.on('pageerror',(e:Error)=>failures.push(e.message));page.on('request',(r:any)=>{if(/^https?:/.test(r.url()))net.push(r.url())})
  await page.goto(pathToFileURL(HTML).href,{waitUntil:'load'});await page.waitForSelector('html[data-ready="1"]',{timeout:10000})
  const act=async(id:string,val:string)=>{
   const q=page.locator('#'+id), tag=await q.evaluate((e:Element)=>e.tagName)
   if(tag==='SELECT')await q.selectOption(val)
   else await q.fill(val)
  }
  const content=(s:string)=>page.locator(s).textContent()
  const path=(s:string)=>page.locator(s).getAttribute('points')
  await act('scope','-1');await act('stage','660');check((await content('#stage-v')).includes('660'),'abyss stage')
  const curve=await path('#curve-chart .candidate')
  await act('slope','2');await act('wall','0');check(curve!==await path('#curve-chart .candidate'),'two curve sliders')
  await act('scope','4');await act('stage','165');check((await content('#stage-v')).includes('硬墙'),'4-15 role')
  const heat=await content('#hot-rows');await act('arch','2');check(heat!==await content('#hot-rows'),'constitution')
  const second=await content('#hot-rows');await act('arch','0');check(second!==await content('#hot-rows'),'V13 heat reference');await act('arch','2');
  const tuned=await content('#hot-rows');await act('intensity','0');check(tuned!==await content('#hot-rows'),'half scale')
  await act('therm-domain','7');check((await content('#heat-focus')).includes('第 7 域'),'heat focus')
  await act('level','39');await act('blend','0');const weapon=await content('#weapon-number')
  await act('blend','5');check(weapon!==await content('#weapon-number'),'weapon share')
  await page.locator('#level').focus();await page.keyboard.press('ArrowRight');check(await page.locator('#level').inputValue()==='40','trusted range keyboard');
  await act('level','40');check((await content('#weapon-delta')).includes('+0%'),'decade anchor')
  await act('profile','low');await act('mirror','0');check((await content('#life-profile')).includes('低频'),'life profile')
  await act('profile','specialist');await act('mirror',await page.locator('#mirror').getAttribute('max'));check(await page.locator('#life-table tr').count()>=1,'life rows')
  const lifeProof=await page.evaluate(()=>{
   const data=JSON.parse(document.getElementById('model-data')!.textContent!)
   const profile=(document.getElementById('profile') as HTMLSelectElement).value
   const scale=data.lifeScales[+(document.getElementById('mirror') as HTMLInputElement).value]
   const c=data.life.find((r:any)=>r.profile===profile&&r.mode==='v15'&&r.smoothScale===scale)
   return !!c && !!Object.keys(c.terminal).length && !!document.getElementById('life-status')?.textContent?.includes(String(c.terminal.reason))
  })
  check(lifeProof,'life selected trace did not render matching terminal')
  await page.locator('#reset').click();check(await page.locator('#scope').inputValue()==='0'&&await page.locator('#level').inputValue()==='40','reset')
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow')
  check(!failures.length&&!net.length,'pageerror or external request: '+JSON.stringify({failures,net}))
  reports.push({viewport:width+'x'+(width===390?844:800),fileUrl:true,offline:true,externalRequests:net.length,unhandledErrors:failures.length,
   checks:['800 stage scope','paired curve parameters','4-15 hardwall','V13/candidate I/II','half scale','heat row','weapon smoothShare','trusted keyboard + fixed anchor','profile + mirror row','actual terminal','reset','no horizontal page overflow']})
  await context.close()
 }
 console.log(JSON.stringify({browser:await browser.version(),reports},null,2))
 } finally {await browser.close()}
}

const flag=process.argv[2]??'--write'
if(flag==='--browser'){
 await browserQA()
}else{
 const d=dataset();validate(d);const html=makeHtml(d)
 const script=html.match(/<script>\(([\s\S]*?)\)\(\);<\/script>/)?.[0]?.slice(8,-9)
 if(!script)throw new Error('inline executable not found')
 execFileSync(process.execPath,['--check','-'],{input:script})
 if(flag==='--check'){
  if(readFileSync(HTML,'utf8')!==html)throw new Error('stale sandbox: regenerate after W2 model reruns')
 }else if(flag==='--write')writeFileSync(HTML,html)
 else throw Error('Usage: --write | --check | --browser')
 console.log(JSON.stringify({flag,file:'docs/design/14g3/wendao-macro-sandbox.html',bytes:Buffer.byteLength(html),
  stages:d.base.length,curveScenarios:d.curve.length,heatGrids:d.heat.grids.flat().length,weaponRows:d.weapon.base.length,
  lifeRows:d.life.length,modelSyntax:'PASS',sourceTree:d.tree}))
}

'use strict'
const root=document.querySelector('#page'), modal=document.querySelector('#seal'),said=document.querySelector('#said')
let clock=null
const key="芦津卷.独立样稿.3",art="../../../../public/art/"
const init=()=>({view:'home',late:false,won:false,hired:false,turn:false,sword:false,hit:0,still:false,stone:300,history:[],tick:0})
let s=init()
try{Object.assign(s,JSON.parse(sessionStorage.getItem(key)))}catch{}
function save(){try{sessionStorage.setItem(key,JSON.stringify(s))}catch{}}
const nav=[
 ['home','仙山','M2 25 12 7l5 9 5-7 8 15M7 20l5-3 4 3 4-3 6 6M5 27h21M18 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0'],
 ['fight','锁妖塔','M16 2v4M6 12q10-3 10-7 0 4 10 7H6M11 13v3l-6 3h22l-6-3v-3M10 19v4l-7 4h26l-7-4v-4M16 13v3m0 5v3'],
 ['cave','洞府','M4 26Q6 4 16 5t12 21H4M11 26v-8q5-8 10 0v8M10 14l6-4 6 4M2 26h28'],
 ['friend','故人','M9 28v-6l-4 5q0-10 8-12 3 2 6 0 8 2 8 12l-4-5v6M11 9a5 5 0 1 0 10 0 5 5 0 1 0-10 0M14 3h4M11 16l6 10 4-10'],
 ['book','长生录','M7 4h19v22H7Q2 26 4 22V7q0-4 3-3v18h19M19 7h4v10h-4zM10 8h5m-5 4h5'],
 ['rebirth','轮回','M6 17a10 10 0 1 1 11 9q-7 0-7-5t6-5q5 0 5-5t-5-5M6 12l-1 6-4-4M16 10v1m0 10v1']
]
const icon=d=>`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}"/></svg>`
const btn=(id,name,cls='',extra='')=>`<button data-go="${id}" class="${cls}" ${extra}>${name}</button>`
const row=(a,b,to)=>to?btn(to,`<span>${a}</span><span>${b}　›</span>`,'row'):`<div class="row"><span>${a}</span><span>${b}</span></div>`
const act=(a,b,c,d)=>`<div class="actions">${btn(a,b,'primary')}${c?btn(c,d,'second'):''}</div>`
const lead=t=>`<p class="lead">${t}</p>`,dim=t=>`<p class="dim">${t}</p>`
const sprite=(file,cls)=>`<img class="${cls}" alt="" src="${art}${file}.webp">`
const summit=(robe='crane')=>sprite('summit/stone','rock')+sprite('summit/'+robe,'monk')+sprite('summit/cloud','fog')
const svg=(x,view='0 0 680 480')=>`<svg aria-hidden="true" viewBox="${view}" class="overlay">${x}</svg>`
const sword=`<g transform="rotate(19 330 235)"><path fill="#b8d9cc" stroke="#ead3a3" stroke-width="2" d="M315 126L324 349 337 411 349 348 346 126Z"/><path fill="#315957" d="M332 134L337 404 346 345 345 128Z"/><path d="M331 55V125" stroke="#c39758" stroke-width="15"/><path stroke="#19413f" stroke-width="12" stroke-dasharray="4 3" d="M331 60V118"/><path fill="#c8a668" d="M266 115L313 120 331 102 351 121 398 114 386 132 350 132 332 150 314 132 276 132Z"/><circle cx="331" cy="126" r="9" fill="#235754"/><path stroke="#aa402c" stroke-width="6" fill="none" d="M331 51Q268 39 280 120T243 244M331 50Q257 49 271 140T222 220"/></g>`
function serpent(win){
 const path="M553 430C671 352 315 450 431 306S608 131 474 108"
 const dots=Array.from({length:27},(_,i)=>`<circle cx="${55+i*22}" cy="${110+i*i%272}" r="${i%4+1}" fill="#a9e6e9" opacity=".53"/>`).join('')
 return svg(`<defs><linearGradient id="scale" x2="0" y2="1"><stop stop-color="#8ec2c4"/><stop offset=".4" stop-color="#204459"/><stop offset="1" stop-color="#122139"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="5"/></filter></defs>
 <g fill="none" stroke="#b0eeef" opacity=".48"><circle cx="463" cy="210" r="181"/><circle cx="463" cy="210" r="169" stroke-dasharray="2 10" stroke-width="6"/><path d="M463 30L617 300H310ZM463 390L307 120H617Z"/></g>
 ${dots}
 <g fill="none" stroke-linecap="round"><path stroke="#93c3c9" stroke-width="81" d="${path}"/><path stroke="url(#scale)" stroke-width="78" d="${path}"/><path stroke="#bde9e5" stroke-width="63" stroke-dasharray="1 15" d="${path}" opacity=".48"/></g>
 <g fill="url(#scale)" stroke="#d1e3dc" stroke-width="2"><path d="M468 120L528 25 453 87 439 33 416 99 339 141 369 165 444 155 520 125 467 132 544 63Z"/><path d="M444 147L361 188 410 183 465 154"/></g>
 <path stroke="#fcd190" stroke-width="6" d="M406 123l26-11"/><path fill="none" stroke="#ffebc1" d="M365 156Q201 91 260 52T348 63M361 161Q242 120 213 191"/>
 <path fill="#132c36" stroke="#d4caab" stroke-width="2" d="M103 410Q121 360 144 315L119 347 78 342 142 293 143 269Q158 244 169 274L165 291 216 320 188 332 167 319 193 412Z"/>
 <g fill="#abdcee66" stroke="#bef4ff"><path d="M255 336L268 184 305 278 298 346ZM277 289L320 202 325 325Z" transform="${win?'translate(30 120) rotate(9 290 280)':''}"/></g>
 <path class="trail" d="M167 319Q286 87 531 208Q425 ${win?420:310} ${win?165:286} 310" fill="none" stroke="#ffe0a5" stroke-width="10" filter="url(#glow)"/>
 <path d="M167 319Q286 87 531 208Q425 ${win?420:310} ${win?165:286} 310" fill="none" stroke="#fff4c1" stroke-width="3"/>
 <path d="M0 414Q161 379 339 408T680 417V480H0" fill="#122836"/><path d="M5 419L166 410 247 422 310 417 484 427" stroke="#99cacd" fill="none"/>`)
}
const sheath=svg(`<g transform="translate(471 268) rotate(29)" stroke-linejoin="round">
<path fill="#183f3c" stroke="#ccab71" stroke-width="2" d="M-14 -93H14L10 95Q0 110 -10 95Z"/>
<path d="M-10 -91V91M-7 -91V91" stroke="#638c78" fill="none"/>
<path fill="#cca763" d="M-16 -93H16V-81H-16ZM-11 85H11L9 98H-9ZM-14 -36H14V-30H-14Z"/>
<ellipse cy="-93" rx="16" ry="4" fill="#0f2223" stroke="#f5d397" stroke-width="3"/>
<path d="M12 -32Q38 -40 17 13T39 57M12 -32Q25 -15 14 20T30 67" stroke="#a9412a" stroke-width="5" fill="none"/></g>`)
const light=svg(`<g fill="none" stroke="#d7ac5b"><ellipse cx="292" cy="382" rx="166" ry="16"/><ellipse cx="292" cy="382" rx="191" ry="23" stroke-dasharray="1 8" stroke-width="4"/></g>`)
const charm=svg(`<g transform="translate(328 237)" fill="none" stroke="#ffdf99"><circle r="196"/><circle r="179" stroke-width="5" stroke-dasharray="1 9"/><circle r="151" stroke-dasharray="65 14"/>${Array.from({length:8},(_,i)=>`<path transform="rotate(${45*i})" d="M-7 195L0 212 7 195 0 166Z" fill="#eec37b"/>`).join('')}</g>`)
function graph(){
 const t=[.9,2.9,6.9,8.9,12.9][s.tick],x=28+(t%2)*136
 return `<svg class="plot" viewBox="0 0 336 90" role="img" aria-label="照水回剑在零点九秒撞冰，迟归一点六秒穿隙。"><rect x="110" y="14" width="108" height="48" fill="#bed6d6"/><rect x="218" y="14" width="68" height="48" fill="#e4d5ac"/><path d="M28 61H302" stroke="#4c675e"/><text x="140" y="45" fill="#254c51" font-size="14">冰合</text><text x="238" y="45" fill="#5f4c20" font-size="14">冰解</text><path stroke="#9c3825" stroke-width="2" d="M${x} 5V28M${x} 52V64"/><circle cx="${x}" cy="10" r="5" fill="#9c3825"/><path d="M246 3V26" stroke="#18544b" stroke-width="3"/><circle cx="246" cy="9" r="5" fill="#18544b"/><g font-size="14" fill="#243b3a" text-anchor="middle"><text x="28" y="81">起手</text><text x="150" y="81">0.9</text><text x="246" y="81">1.6</text><text x="302" y="81">2 秒</text></g></svg>`
}
function build(v){
 let info=(mode,bg,scene,cap,sub,k,h,body)=>({mode,bg,scene,cap,sub,k,h,body})
 const battle=(k,h,body,win=false)=>info('fight','summit/void.webp',serpent(win),'玄冥妖尊',win?'寒潭 · 冰解':'寒潭 · 冰合',k,h,body)
 const home=(k,h,body)=>info('mountain','summit/'+(s.turn?'spring':'pine')+'.webp',summit(s.turn?'linen':'crane'),'沈砚　·　'+(s.turn?'炼气初期':'元婴中期'),s.turn?'第二世　重返芦津':'第一世　芦津渡',k,h,body)
 const cave=(k,h,b)=>info('cave','scene-alchemy.jpg',sprite('spirit/ding','art')+light,'赤炎丹台','旧炉 · 聚气丹',k,h,b)
 const paper=(k,h,b)=>info('book','scene-sanctuary.jpg',charm+svg(sword),'候潮','青竹剑　·　第一世',k,h,b)
 const gate=(k,h,b)=>info('soul','summit/void.webp',sprite('spirit/soul','art')+charm,'长生录　·　因果镜','芦津卷',k,h,b)
 if(s.turn&&['fight','cave','friend','rebirth'].includes(v))return gate('第二世　·　旧地','隔世回望',lead((s.sword?'候潮随身。':'候潮仍在清玄手中。')+'旧炉已交药庐，今身尚未重开洞府。')+act('book','翻上一世','reset','重置样例'))
 switch(v){
 case 'home':return s.turn?home('景和五年　·　春','一身又轻',lead(s.sword?'渡口依旧。你解下候潮，放在船头。':'舟过芦津。撑船的人扶了一下腰间的旧剑，向你让开半步。')+row('今身盘缠',75+s.stone+' 石')+row('旧路已许','自修至元婴中期')+act('book','循剑看旧事','reset','再走一回')):
 home('景和五年　·　初春','一夜归山',lead(s.hired?'泉流回到炉底。下一炉，只等两株青灵草。':'山中已过八月。药炉熄了，泉水却还在往田里流。')+'<hr>'+row('离山八小时','收四株 · 成一丹','cause')+row('寒潭旧战',s.won?'仿影胜 · 11.6 秒':'五次回锋撞冰','fight')+act(s.hired?'cave':'cause',s.hired?'看续炉安排':'查炉中余药','friend','赴清玄之约'))
 case 'cause':return cave('离山八小时　·　药庐','四株去了哪里',lead('收下四株青灵草。两株入炉，另两株已随船交给北岸。')+row('开炉一回','聚气丹一枚')+row('北岸旧约','二株 · 已交')+row('余草','零株')+dim('田原定收四株即停。泉水仍护着留种的母株。')+act('cave','去田边改安排'))
 case 'cave':return cave('院中　·　六股水',s.hired?'水已回炉':'再分一眼泉',lead(s.hired?'母株另留。两股水温炉，下一炉从两株新草入库时开始。':'修行的两股不动。余水一半照看药坡，一半从凝石浅槽引回温炉。')+row('药坡 · 每时','收草 18 株')+row('两株从头长','400 秒')+row('温炉 · 一炉',s.hired?'120 秒':'180 → 120 秒')+dim(s.hired?'第 520、920、1,320 秒各成一丹，随即恢复凝石。新草还未入库。':'六株续三炉。首丹从 580 秒提前到 520 秒，期间每小时少凝 12 石。')+act(s.hired?'stop':'water',s.hired?'撤回安排':'预览三炉','cause','查旧账'))
 case 'fight':return battle('锁妖塔　·　第五十层','冰上折锋',lead('照水七回，五回撞冰。寒气先至，人倒在第 14.4 秒。')+row('敌余气血','163.2 / 6,576')+row('当时的剑','候潮 · 照水')+dim('筑基旧战 · 攻体各 480。今身已变，只以仿影对照，不付药、不记真胜。')+act('traces','回看五处冰痕',s.won?'win':'book',s.won?'看仿影结果':'看当年的剑'))
 case 'traces':return battle('旧战回放　·　照水','归剑早了',`<div class="dots">${[.9,2.9,6.9,8.9,12.9].map((x,i)=>btn('tick'+i,x.toFixed(1),'','aria-label="第'+(i+1)+'次撞冰 '+x+'秒" aria-pressed="'+(s.tick===i)+'"')).join('')}</div>`+graph()+lead('第 '+[.9,2.9,6.9,8.9,12.9][s.tick]+' 秒，回锋只入 92.16。把剑迟收七拍，等冰隙露出来。')+act('kit','翻剑谱改法'))
 case 'kit':return paper('御剑　·　同敌试影','照水与迟归',lead('去时少了二百四十点，留给回来的一剑。')+row('照水','去 576　回 384')+row('迟归','去 336　回 624')+graph()+dim('两式原量相同。迟归改在每式 1.6 秒回，失去早收的机会。')+act('late','试用迟归','fight','仍用照水'))
 case 'late':return battle('仿影　·　已换迟归','等冰开',lead('原敌、原时令、原攻体。只改这一式，神通仍在第 2.9 秒出手。')+row('下一次回锋','1.6 秒')+dim('本场交给神识。重听战报也不会消耗真药。')+act('retry','同敌再战','kit','再看剑谱'),true)
 case 'play':return battle('仿影再战　·　迟归','一剑过潭',
 '<div id="meters"></div><input class="track" aria-label="逐击回放" type="range" min="0" max="17" value="'+s.hit+'"><div class="actions">'+btn("run","播放","primary")+btn("next","下一击","second")+btn("finish","看结局","second")+'</div>',true)
 case 'win':return battle('仿影　·　迟归胜','剑还，冰已解',lead('四次回锋穿过冰隙。第 11.6 秒，寒潭静了。')+row('原局 · 照水','败　14.4 秒')+row('再战 · 迟归','胜　余血 1,200')+dim('试影留在剑谱。真塔实绩未改。')+act('friend','去见清玄','again','再看原局'),true)
 case 'friend':return info('friend','summit/tide.webp',summit('snow')+sheath,'清玄','渡口故人　·　未拜师','故人　·　芦津渡','一只旧剑鞘','<blockquote>“这回不学出剑。<br>我想知道，您在等什么。”</blockquote>'+lead(s.won?'你把迟归慢慢使给他看。学不学得会，还要看他自己。':'他以指量了量鞘口，恰好比候潮宽出一线。')+row('候潮 · 真品','仍在沈砚手中','book')+act('rebirth','看身后安排','book','翻旧页'))
 case 'book':return paper('长生录　·　物篇','候潮','<blockquote>以竹为剑，题曰候潮。<br>五层归来，刃间留鳞。</blockquote>'+row('初世 · 曾历','寒潭受阻',s.turn?null:'fight')+(s.won?row('仿影 · 非战绩','迟归破冰'):'' )+lead(s.turn?(s.sword?'景和五年春，候潮入囊。清玄持空鞘而归。':'景和五年春，清玄受剑。渡口风紧，他将鞘口缠了两匝。'):'清玄带来一柄空鞘。剑还在我手上。')+act(s.turn?'home':'friend',s.turn?'归山':'访持鞘之人',s.turn?'reset':'rebirth',s.turn?'重置样例':'看传承'))
 case 'rebirth':return gate('第一世　·　尚未落定','谁带走候潮',lead('一柄真剑与一袋灵石，只能带一样。已悟的剑法，无须装入行囊。')+row('候潮',s.sword?'随身 · 不能赠':'拟赠清玄')+row('私财 900 石',s.sword?'留药庐 900':'随身 300 · 留 600')+row('主传一格',s.sword?'换成灵石':'换成真剑','swap')+dim((s.sword?'若改携钱，最多 533 石。':'携钱上限 533 石。此例自取 300。')+'留世仍可用原剑，预览不交割。')+act('preview','预览交割','home','今日留下'))
 }
}

const group=v=>({cause:'cave',kit:'fight',play:'fight',traces:'fight',late:'fight',win:'fight'}[v]||v)
function paint(focus='',y=0){
 stopTrack()
 const {mode,bg,scene,cap,sub,k,h,body}=build(s.view)
 document.body.classList.toggle('still',s.still)
 root.innerHTML=`<header><div class="brand"><span class="stamp">芦<br>津</span>问鼎长生录</div>${btn('still',s.still?'开动效':'静景','', 'aria-pressed="'+s.still+'"')}</header>
 <div class="scene ${mode}" style="background-image:url('${art+bg}')">${scene}<div class="caption"><small>${sub}</small>${cap}</div></div>
 <section class="paper"><div class="bar"><span>芦津卷　／　示例存档</span>${s.history.length?btn('back','‹　返回'):btn('guide','读卷指引')}</div>
 <main><div class="eyebrow">${k}</div><h1 tabindex="-1">${h}</h1>${body}</main>
 <div class="note"><span>独立样稿　·　不接入游戏</span>${btn('reset','重置样例')}</div></section>
 <nav aria-label="行至">${nav.map(([id,n,d])=>btn(id,icon(d)+n,'',group(s.view)===id?'aria-current="page"':'')).join('')}</nav>`
 document.title=h+' · 问鼎长生录'
 if(s.view==="play")moveHit(s.hit)
 save()
 const el=focus?root.querySelector('[data-go="'+focus+'"]'):null
 window.scrollTo(0,y)
 if(el){el.focus({preventScroll:true});if(el.getBoundingClientRect().bottom>innerHeight-78)el.scrollIntoView({block:'center'})}
 else root.querySelector('h1').focus({preventScroll:true})
}
function ask(title,txt,a,n,cls=''){
 stopTrack()
 modal.innerHTML=`<h2 id="ask">${title}</h2>${txt}<div class="actions">${btn('cancel','取消','second','autofocus')}${btn(a,n,'primary '+cls)}</div>`
 modal.showModal()
}
function go(id){
 if(id==='back'){
   const q=s.history.pop()
   if(q){s.view=q.v;paint(q.f,q.y)}
   return
 }
 if(id==='still'){s.still=!s.still;paint(id,scrollY);return}
 if(id==='guide'){ask('从哪一页读起',lead('查炉中余药，改派泉水。看寒潭旧战，试一回迟归。到渡口见清玄，再入因果镜。')+dim('试影不改真战。所有变化只在此页签内。可用 Tab 选择、回车进入、Esc 退回。'),'cancel','知道了');return}
 if(id==='reset'){ask('重读芦津卷',lead('将清除本页签的示例选择，回到第一世归山。'),'clear','重置样例','danger');return}
 if(id==='water'){ask('只做三炉',row('凝石两股','改供温炉')+row('青灵草','新收六株')+row('完成后','恢复凝石')+dim('不动护修与母株。供水不足就停，不自动买草。'),'hire','照此续炉');return}
 if(id==='preview'){ask('此身到此为止',lead(s.sword?'候潮随身，清玄只留空鞘。九百石全归药庐。':'候潮赠清玄，今后须向他借。携三百石，六百石给药庐。')+dim('当世修为、塔层重来。药庐接管旧炉。已悟仍在。新身先按熟路自修至元婴中期，择命留待本人。')+dim('确认后示例进入第二世，返回不能撤销。'),'seal','确认兵解','danger');return}
 if(id==='cancel')return
 if(id==='clear'){s={...init(),still:s.still};paint();return}
 if(id==='seal'){s.turn=true;s.history=[];s.view='home';s.hired=false;paint();return}
 if(id==='swap'){s.sword=!s.sword;s.stone=s.sword?0:300;paint(id,scrollY);said.textContent=s.sword?'候潮改随身，私财全留':'候潮改赠清玄，携三百石';return}
 if(id.startsWith('tick')){s.tick=+id.slice(-1);paint(id,scrollY);said.textContent=root.querySelector('.lead').textContent;return}
 if(id==='hire'||id==='stop'){s.hired=id==='hire';paint(s.hired?'stop':'water',scrollY);said.textContent=root.querySelector('h1').textContent;return}
 let v=id
 if(id==='retry'){s.hit=0;v='play'}
 if(id==='finish'){s.won=true;v='win'}
 if(id==='next'){stopTrack();moveHit((s.hit+1)%iceHits.length);return}
 if(id==='run'){toggle();return}
 if(id==='again'){v='fight'}
 if(v!==s.view){s.history.push({v:s.view,f:id,y:scrollY});s.history=s.history.slice(-30)}
 s.view=v;paint()
}
document.addEventListener('input',e=>{if(e.target.matches('.track')){stopTrack();moveHit(+e.target.value)}})
function stopTrack(){
 clearTimeout(clock);clock=null
 const a=root.querySelector('[data-go=run]')
 if(a)a.textContent='播放'
}
function moveHit(i){
 s.hit=Math.min(i,iceHits.length-1)
 const [t,what,condition,damage,hp,me]=iceHits[s.hit]
 const move={去:'剑出',回:'回锋',来:'寒气袭身',神:'神通'}[what]
 const text=t.toFixed(1)+' 秒 · '+move+({露:'穿隙',冰:'撞冰'}[condition]||'')+'　'+damage
 const field=root.querySelector('.track')
 field.max=iceHits.length-1;field.value=s.hit;field.setAttribute('aria-valuetext',text)
 const legend=root.querySelector('.caption small')
 const step=Math.round(t*10)
 legend.textContent=hp===0?'寒潭 · 胜':step%60<40&&step%20>=6&&step%20<14?'寒潭 · 冰合':condition==='露'?'寒潭 · 冰隙':'寒潭 · 水静'
 root.querySelector('#meters').innerHTML=row('玄冥妖尊',hp+' / 6576')+'<div class="meter enemy"><i style="width:'+100*hp/6576+'%"></i></div>'+row('沈砚',me+' / 4800')+'<div class="meter"><i style="width:'+100*me/4800+'%"></i></div>'+lead(text)
 root.querySelectorAll('.blade').forEach(e=>e.remove())
 const [x,y]=what==='来'?[156,286]:what==='回'?[295,320]:[400,147]
 root.querySelector('.overlay').insertAdjacentHTML('beforeend','<path class="blade" transform="translate('+x+' '+y+')" d="M0 -36L5 -5 30 0 5 5 0 36 -5 5 -30 0 -5 -5Z"/>')
 if(s.hit===iceHits.length-1){stopTrack();root.querySelector('[data-go=next]').textContent='从头看'}
 else root.querySelector('[data-go=next]').textContent='下一击'
 save()
}
function toggle(){
 if(clock){stopTrack();return}
 if(s.hit===iceHits.length-1)moveHit(0)
 const advance=()=>{
  if(s.hit===iceHits.length-1||s.view!=='play')return stopTrack()
  clock=setTimeout(()=>{moveHit(s.hit+1);advance()},1000*(iceHits[s.hit+1][0]-iceHits[s.hit][0]))
 }
 advance();root.querySelector('[data-go=run]').textContent='暂停'
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTrack()})
document.addEventListener('click',e=>{
 const a=e.target.closest('button[data-go]')
 if(!a)return
 if(modal.open)modal.close()
 go(a.dataset.go)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open)go('back')})
paint()


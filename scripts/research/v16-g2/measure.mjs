// Serialized by Playwright. Count whole panels and hit boxes, not the individual glyphs.
// Art-only layers and transparent containers without a hit area are not panels.
export function measure() {
  const box = e => {
    const {x,y,width:w,height:h}=e.getBoundingClientRect();
    const clean=n=>Math.round(n*100)/100;
    return [x,y,w,h].map(clean);
  };
  const visible = e => e.offsetWidth && e.offsetHeight && getComputedStyle(e).visibility!=='hidden';
  const buttons=[...document.querySelectorAll('button,a[href],[role=switch],[role=button]')].filter(visible);
  const ui = [...new Set([...buttons,...document.querySelectorAll([
    '[data-primitive=P04]', '[data-primitive=P09]', '.wd-voice-bubble','.wd-voice-portrait',
    '.wd-zen-realm-plate', '.wd-seat-v16-badge','.wd-pulse-current','.wd-compare-first',
    '.wd-sword-compare-card strong','.wd-weapon-reading > *','.wd-sword-flash',
    '.wd-altar-name','.wd-star-sample','.wd-star-funds','.wd-star-foot [role=alert]',
    '.mg-power-banner','.wd-float-note','.wd-rail-card','.wd-ledger','.wd-armory-rail-card',
    '.wd-altar .wd-scroll-left','.wd-altar .wd-scroll-right',
  ].join(','))])].filter(visible);
  const name=e=>(e.ariaLabel||e.innerText||e.className).trim().replaceAll('\n',' ').slice(0,34);
  const targets=buttons.map(e=>{
    const [x,y,w,h]=box(e), hit=document.elementFromPoint(x+w/2,y+h/2);
    return {label:name(e),box:[x,y,w,h],enabled:!e.disabled,hit:e.contains(hit),blocker:e.contains(hit)?'':hit?.className};
  });
  const select = s => {
    const el=[...document.querySelectorAll(s)].find(visible);
    return el?box(el):null;
  };
  const rects=[];
  for(const e of ui){
    let {left:x,right:r,top:y,bottom:b}=e.getBoundingClientRect();
    for(let a=e.parentElement;a;a=a.parentElement){
      const style=getComputedStyle(a),clip=a.getBoundingClientRect();
      if(style.overflowX!=='visible'){x=Math.max(x,clip.left);r=Math.min(r,clip.right)}
      if(style.overflowY!=='visible'){y=Math.max(y,clip.top);b=Math.min(b,clip.bottom)}
    }
    x=Math.max(x,0);r=Math.min(innerWidth,r);
    y=Math.max(y,72);b=Math.min(700,b);
    if(r>x && b>y) rects.push({name:name(e),x,y,r,b});
  }
  const cuts=[...new Set(rects.flatMap(e=>[e.x,e.r]))].sort((a,b)=>a-b);
  let area=0;
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1], c=cuts[i];
    let end=72;
    for(const q of rects.filter(e=>e.x<c&&e.r>a).sort((u,v)=>u.y-v.y)){
      area+=Math.max(0,q.b-Math.max(end,q.y))*(c-a);
      end=Math.max(end,q.b);
    }
  }
  const pct=innerWidth===390 ? +(area/390/628*100).toFixed(3) : undefined;
  const hud=select('.wd-sky-hud'), dock=select('.wd-dock-wrap'), band=select('.wd-cult-action-band,.wd-armory-action-band,.wd-tower-action-band,.wd-call-band');
  const nav=select('.wd-scene-seal-bar');
  const overflow=[...document.querySelectorAll('.wd-shell *')].filter(e=>visible(e)&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+1&&
    (e.children.length===0 || ['hidden','clip','scroll','auto'].includes(getComputedStyle(e).overflowX)))
    .map(e=>[e.className,e.scrollWidth-e.clientWidth]).slice(0,15);
  if(innerWidth===390){
    const layer=document.createElement('div');
    layer.id='qa-overlay';
    layer.style.cssText='position:fixed;inset:72px 0 auto;height:628px;outline:2px solid #ffff44;z-index:2147483647;pointer-events:none';
    for(const {x,y,r,b} of rects){
      let el=document.createElement('div');
      Object.assign(el.style,{position:'absolute',left:x+'px',top:(y-72)+'px',width:(r-x)+'px',height:(b-y)+'px',background:'#e93b7360',outline:'1px solid #b61b4e'});
      layer.append(el);
    }
    const tag=document.createElement('strong');
    tag.style.cssText='position:absolute;top:-69px;left:4px;background:#081f26;color:white;padding:6px 10px;font:16px system-ui';
    tag.textContent='72–700  ·  '+pct+'%';
    layer.append(tag);
    document.body.append(layer);
  }
  return {pct,hud,band,dock,navBottom:nav?.[1]+nav?.[3],
    actor:select('.wd-sword-pedestal-tilt > *, .wd-arrival-figure, .wd-seat-v16, .wd-tower-island'),
    bladeHeight:document.querySelector('.wd-sword-pedestal-tilt > *')?.clientHeight,
    columns:['.wd-scroll-left','.wd-scroll-center','.wd-scroll-right'].map(s=>select(s)?.[2]),
    rootOverflow:document.documentElement.scrollWidth-innerWidth,overflow,targets,rects};
}

// Read only the real drawing and the hit regions presented in Chromium.
export function watchDrawing() {
  const ctx=CanvasRenderingContext2D.prototype;
  const draws = { boards:0, field:0, lesson:0, glyphs:[], hidden:0, events:[] };
  window.__mountainChecks = draws;
  const clear=ctx.clearRect;
  ctx.clearRect=function(...args){
    const board=this.canvas;
    if(board.matches?.('canvas[data-tutorial-board], .rts-stage > canvas')){
      draws.boards++;
      if(board.hasAttribute('data-tutorial-board')) draws.lesson++;
      else draws.field++;
      if(document.hidden) draws.hidden++;
      draws.glyphs=[];
    }
    return clear.apply(this,args);
  };
  const text=ctx.fillText;
  ctx.fillText=function(label,x,y,...rest){
    const board=this.canvas;
    if(board.matches?.('canvas[data-tutorial-board],.rts-stage > canvas') && /^(相|易主！|合围破防|[−-]\d+)$/.test(String(label))){
      const last=draws.events.at(-1), now=performance.now();
      if(!last || last.label!==label || now-last.at>500)
        draws.events.push({label,at:now,frame:draws.boards});
    }
    if(board.hasAttribute?.('data-tutorial-board') && draws.glyphs.length<100){
      const m=this.getTransform(), {x:px,y:py}=new DOMPoint(x,y).matrixTransform(m);
      // The troop number is drawn at node-local (0,12): use the actual
      // transformed origin, not a second projection of base map coordinates.
      if(x===0 && y===12 && /^\d+$/.test(String(label)))
        draws.glyphs.push([String(label),m.e/board.width,m.f/board.height,px/board.width,py/board.height]);
    }
    return text.call(this,label,x,y,...rest);
  };
}
export function inspectLayout() {
  const top=[...document.querySelectorAll('dialog[open]')].at(-1);
  const q = s => document.querySelector(s);
  const scope = top || q('.rts-sandbox') || q('[data-world-map]') || q('[data-scene=sect]') || q('main');
  const bad={}, round=n=>Math.round(n*100)/100;
  const problem=(tag,detail)=>(bad[tag]??=[]).push(detail);
  const root=document.documentElement;
  const overflow=[root.scrollWidth-root.clientWidth,root.scrollHeight-root.clientHeight];
  if(overflow.some(n=>n>0)) bad.overflow=overflow;
  const jargon=scope.innerText.match(/\b(?:RTS|Canvas|DPS|FPS|AI|Cooldown|Tutorial|API|HUD|UUID|JSON)\b/ig);
  if(jargon) bad.jargon=jargon;
  let min=Infinity,hits=0,checked=0,clipped=0;
  for(const el of scope.querySelectorAll('button:enabled, summary, a[href], input:enabled, select:enabled, [role=button][tabindex]')){
    if(el.closest('[inert]')||!el.checkVisibility({visibilityProperty:true})) continue;
    const b=el.getBoundingClientRect();
    if(!b.width||!b.height) continue;
    const name=(el.getAttribute('aria-label')||el.innerText||el.className||el.tagName).trim().slice(0,22);
    const x=b.x+b.width/2,y=b.y+b.height/2;
    const size = Math.min(b.width,b.height);
    min=Math.min(min,size);
    if(size<43.99) problem('small',[name,round(b.width),round(b.height)]);
    let hidden=false;
    for(let a=el.parentElement;a&&a!==document.body;a=a.parentElement) {
      const r=a.getBoundingClientRect(), s=getComputedStyle(a);
      if ((/auto|scroll/.test(s.overflowX) && (b.left<r.left-.5 || b.right>r.right+.5)) ||
          (/auto|scroll/.test(s.overflowY) && (b.top<r.top-.5 || b.bottom>r.bottom+.5))) {hidden=true;break;}
    }
    // A zoomed battle is pannable; its off-camera points are not HUD controls.
    if(el.matches('.rts-point') && (x<0 || x>=innerWidth || y<0 || y>=innerHeight)) hidden = true;
    if(hidden){clipped++; continue;}
    const target = document.elementFromPoint(x,y);
    checked++;
    if(el.contains(target)) hits++; else problem('covered',[name,target?.className?.toString().slice(0,30)]);
    if(b.left<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5)
      problem('edge',[name,...[b.left,b.top,b.right,b.bottom].map(round)]);
  }
  return {size:[innerWidth,innerHeight],power:root.dataset.inkPower,checked,hits,clipped,min:Number.isFinite(min)?round(min):null,
    ...(Object.keys(bad).length && {bad})};
}

// Stress the primary gear controls after rotating the same touch viewport.
// Use real touch moves to reach a different item on a long horizontal rack.
import {run} from './driver.mjs';
import {axe,blade} from './seed.mjs';

const phase=process.argv[2]||'final';
async function test({p,ready,gone,act,check,note,read,by,shot,wait,$}) {
  const session=await p.context().newCDPSession(p);
  const close='dialog[open] .ink-close';
  const choose='[data-weapon='+axe+']';
  const library='[data-gear=library]';
  async function sample(id) {
    await wait(330);
    const snap=await p.evaluate(()=>{
      const box=e=>e.getBoundingClientRect();
      const visible=e=>{
        const r=box(e);
        const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return e===hit || e.contains(hit);
      };
      const one=e=>{
        const r=box(e);
        return [e.classList[0]||e.textContent.slice(0,10),Math.round(r.x),Math.round(r.y),
          +r.width.toFixed(1),+r.height.toFixed(1),e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight,visible(e)];
      };
      const reading=document.querySelector('.weapon-reading');
      const rack=document.querySelector('.weapon-rack');
      const selected=rack?.querySelector('[aria-pressed=true]');
      const positioned=selected && box(selected).left>=box(rack).left-1 && box(selected).right<=box(rack).right+1;
      const list=Array.from(document.querySelectorAll('.moon-window,.hall-actions button,[data-gear=library],.gf-attire'));
      const buttons=list.filter(e=>e.offsetWidth).map(one);
      const first=document.querySelector('.scene-library');
      const item=first?.querySelector('[data-relic]');
      const cut=reading && reading.scrollHeight-reading.clientHeight>1;
      return {size:[innerWidth,innerHeight],buttons,reading:reading && one(reading),cut,
        moon:reading && one(document.querySelector('.moon-window')), selected:selected && one(selected),
        positioned,library:first && one(first),first:item && one(item)};
    });
    check(true,id+' 布局',snap);
    note(snap.buttons.every(b=>b[7] && b[3]>=43.95 && b[4]>=43.95),id+' 主控命中且≥44',snap.buttons);
    if (snap.moon) {
      note(snap.positioned,id+' 所选器物完整可见',snap.selected);
      note(!snap.cut,id+' 主兵栏无纵向裁字',snap.reading);
    } else {
      note(snap.first?.[7] && snap.library[4]>=44,id+' 首件藏兵可见可按',snap.library);
    }
    await shot(id,10);
    return snap;
  }
  async function reachAxe() {
    const hit=()=>$(choose).evaluate(e=>{
      const b=e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
    });
    for(let i=0;i<4 && !await hit();i++) {
      const b=await $('.weapon-rack').boundingBox();
      const y=Math.floor(b.y+b.height/2);
      const fire=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
      await fire('touchStart',b.x+44);
      for(let n=1;n<=10;n++) await fire('touchMove',b.x+44+(b.width-88)*n/10);
      await fire('touchEnd');
      await wait(520);
    }
    check(await hit(),'横滑至重刀可按');
  }
  await act('[data-hub-entry=dock-gear]','仙山入阁');
  await ready('.weapon-hall');
  for(const [width,height] of [[390,844],[320,568],[844,390]]) {
    await p.setViewportSize({width,height});
    const worn=await sample('hall'+width);
    await reachAxe();
    await act(choose,'试换重刀 '+width);
    const trial=await sample('try'+width);
    const dy=Math.abs(trial.moon[4]-worn.moon[4]);
    note(dy<=1,'试换月台不抖 '+width,dy);
    check((await read()).equippedBySlot.weapon===blade,'预览装束未变');
    await act(by('撤选'),'重回佩剑 '+width);
    await wait(300);
    const visible=await $('.weapon-rack [aria-pressed=true]').evaluate(e=>{
      const b=e.getBoundingClientRect(),r=e.parentElement.getBoundingClientRect();
      return b.left>=r.left-1 && b.right<=r.right+1;
    });
    note(visible,'撤选重见佩剑 '+width,visible);
    await act(library,'看全身 '+width);
    await ready('.gear-stage');
    const body=await sample('body'+width);
    if (body.first?.[7]) {
      await act($('.scene-library [data-relic]').first(),'点首项 '+width);
      await ready('dialog[open]');
      await act(close,'合起 '+width);
      await gone('dialog[open]');
    }
    await act(library,'回月窗 '+width);
    await ready('.weapon-hall');
  }
  await session.detach();
}

await run(phase,[['compact',test]],true);

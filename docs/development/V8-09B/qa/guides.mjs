import {scene,law} from './driver.mjs';

export async function guided(t,anchor) {
  const target=t.by('.guide-spotlight[data-guide="'+anchor+'"]');
  await t.show(target);
  await t.wait(430);
  const probe=await target.evaluate(e=>{
    const r=e.getBoundingClientRect(), f=document.activeElement, b=f.getBoundingClientRect();
    return { visible:r.width>0&&r.height>0&&r.right>=0&&r.bottom>=0&&r.left<innerWidth&&r.top<innerHeight,
      focused:e.contains(f), active:f.ariaLabel||f.innerText.slice(0,15),
      hit:f.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),hint:e.dataset.guideHint };
  });
  t.check(probe.visible && !!probe.hint,'聚光 '+anchor,probe);
  t.note(probe.focused && probe.hit,'聚光焦点可触',[anchor,probe]);
  return target;
}

async function codex(t,chapter,goal,anchor) {
  await t.action('.hub-fixed-dock button:has-text("仙途录")','仙途录');
  await t.action(t.by('.story-ch-pill').nth(chapter-1),'第'+chapter+'章');
  await t.action(t.by('.story-goal-list li').filter({hasText:goal}).locator('.story-jump-btn'),goal+' · 前往');
  await guided(t,anchor);
}
export async function guides(t) {
  await codex(t,6,'八枚问道','nascent-first-star');
  await t.shot('first-guide');
  await t.action('[data-guide=nascent-first-star]','点第一星','Enter');
  await t.show('[data-sheet="talents:node:path_breath"]');
  await t.page.keyboard.press('Escape');
  await t.gone('dialog[open]');
  t.note(await t.page.evaluate(()=>document.activeElement.dataset.guide)==='nascent-first-star','Esc 归焦','first');
  await t.home();
  await codex(t,6,'两座上古','talents-constellations');
  await t.shot('constellation-guide');
  await t.home();
  await codex(t,6,'虚空星孔','talents-cores');
  await t.shot('core-guide');
  await t.close();
  await t.home();
  await codex(t,8,'两道天道','law-weave-reverse_venom');
  await t.shot('law-guide');
  await t.close();
  await t.home();
  await t.gates();
  await t.action(scene+' .singularity-stamp','星道破境阶碑');
  await t.action(t.by('.dao-stele-node').first(),'立宫择天');
  await t.action(t.by('.dao-proof-list li').filter({hasText:'择定星宫'}).locator('button'),'前往择宫');
  await guided(t,'talents-palace');
  await t.shot('palace-guide');
}
export async function income(t) {
  await codex(t,8,'两道天道','law-essence');
  await t.shot('income-guide');
  await t.close();
  await t.show(law);
}
export async function enlighten(t) {
  await codex(t,4,'踏入化神','talent-enlighten');
  await t.shot('enlighten-guide');
  await t.action('[data-guide=talent-enlighten]','燃念悟道');
  t.check((await t.read()).talentPoints===1,'首枚悟道点');
}
export const via = [['guides',guides,'full',true],['income',income,'poor'],['enlighten',enlighten,'dry']];

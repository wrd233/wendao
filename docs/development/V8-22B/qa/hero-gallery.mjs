// Offline review of full-size transparent masters. No image editing, no external refs.
import {writeFile} from 'node:fs/promises';
const [out]=process.argv.slice(2);
if(!out)throw Error('hero-gallery.mjs <new output.html>');
const plates=[
 ['01-plain-original.png','素竹','竹节、旧裂与麻束，无雷无焦痕'],
 ['09-nine-scorch-matte-original.png','九痕无雷','三组各三处表面焦痕，不发光，无外溅'],
 ['03-one-thunder-original.png','一雷藏于回锋','旧裂边一线低亮的玻化纹，未换剑刃'],
 ['06-deep-thunder-matte-original.png','深炼雷意','同一竹身中的亮矿脉、碳层和竹纤维'],
 ['05-bamboo-mirror-original.png','同材异形 · 竹镜','编竹、冷镜面、上吊环；非正式新增物']
];
const tone='gray'+'scale';
await writeFile(out,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>候潮 · 详情原画验收</title><style>
:root{color-scheme:dark;--bg:#11161a;--paper:#eadfca;--ink:#162025}*{box-sizing:border-box}body{font:16px/1.6 system-ui;margin:0;color:var(--paper);background:var(--bg)}
main{max-width:1152px;margin:auto;padding:24px clamp(12px,4vw,30px)}h1{margin:.15em 0}.sub{color:#b4a893;margin:4px 0 13px}nav{display:flex;gap:6px;flex-wrap:wrap}button{padding:6px 10px;border:1px solid #45544e;min-height:44px;font:inherit;background:#1c292e;color:var(--paper);border-radius:8px}button[aria-pressed=true]{outline:2px solid #8abaaa}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}figure{margin:0;padding:12px;background:var(--ink);border-radius:10px}figcaption{line-height:1.45}figcaption b{display:block}figcaption span{color:#cac0a9;font-size:.85rem}.hero{width:100%;aspect-ratio:3 / 2;object-fit:contain}.strip{display:flex;gap:5px;align-items:end;height:108px;overflow:hidden;margin-top:6px}.strip img{object-fit:contain;display:block}main[data-tone=mono] img{filter:${tone}(1)}main[data-tone=low] img{filter:brightness(.48)}@media(max-width:600px){section{grid-template-columns:1fr}main{padding-top:10px}.strip{height:100px}}
</style><main><h1>候潮 · 同一剑身</h1><p class="sub">五张透明详情原画，四态青竹和同材竹镜。下方尺寸为详情原画缩样检查，不是另外绘制的小像资产；专门的小像另见资产包。</p><nav aria-label="检视画面"><button data-tone="ink" aria-pressed="true">暗墨原色</button><button data-tone="mono" aria-pressed="false">去色轮廓</button><button data-tone="low" aria-pressed="false">低亮暗底</button></nav><section>
${plates.map(([src,name,ev])=>`<figure><figcaption><b>${name}</b><span>${ev}</span></figcaption><img class="hero" src="${src}" alt="${name}原画"><div class="strip" aria-hidden="true">${[16,24,32,48,96].map(n=>`<img src="${src}" width="${n}" height="${n}" alt="">`).join('')}</div></figure>`).join('')}
</section></main><script>
for(const b of document.querySelectorAll('nav button')) b.onclick=()=>{
 document.querySelector('main').dataset.tone=b.dataset.tone;
 for (const button of document.querySelectorAll('nav button')) button.setAttribute('aria-pressed',String(button===b));
};
</script></html>`,{flag:'wx'});

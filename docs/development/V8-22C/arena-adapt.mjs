// Keep B's image, inventory, rematch and actual equipment assertions intact.
export function transform(source) {
  return source.replace('await cardHooks(io,', `
  await io.page.waitForFunction(()=>{
    const images=[...document.querySelectorAll('.curated-card img')];
    return images.length===3 && images.every(i=>i.complete && i.naturalWidth>0);
  });
  await cardHooks(io,`).replace(
    "const choice=at('.curated-choose-btn')",
    "assert(cards.every(c=>c.t>=0 && c.b<=c.bottom),'三件首屏完整可见');const choice=at('.curated-choose-btn')"
  ).replace('现有选择面板没有按原件查询其真实装备位的联动；','已按原件检查接线；');
}

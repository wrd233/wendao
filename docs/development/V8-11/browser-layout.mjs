// Executed by Chromium. Do not flatten a scrolling journal or inspect an inert
// page behind a modal. A local-scroll item outside the visible region isn't a hit.
export function inspectSurface() {
  const dialogs = [...document.querySelectorAll('dialog[open]')].reverse();
  const top = dialogs.find(d => {
    const b = d.getBoundingClientRect();
    return d.contains(document.elementFromPoint(b.x + b.width / 2, b.y + Math.min(22, b.height / 2)));
  });
  const panel = document.querySelector('[data-scene=meridian]');
  const root = top ?? panel ?? document.body;
  const outside = !!top && !top.matches('[data-sheet^="meridian:"],[data-meridian-journal]') &&
    !top.querySelector('[data-pulse-day],[data-pulse-trial],[data-pulse-result]');
  const selector = outside ? '[data-meridian-return],[data-meridian-choice],[data-meridian-verdict] button' :
    'button:enabled,input:enabled,[role=button][tabindex],select:enabled';
  const tested = [], misses = [], offstage = [], small = [], scroll = [], contacts = [], blur = [], flow = [];
  const round = n => Math.round(n * 10) / 10;
  for (const el of root.querySelectorAll(selector)) {
    if (el.closest('[inert],.scene-topbar,.scene-guide-banner') || !el.checkVisibility({visibilityProperty:true})) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const label = (el.getAttribute('aria-label') || el.innerText || el.placeholder || el.tagName)
      .replace(/\s+/gu, '').slice(0, 20);
    const size = [round(r.width), round(r.height)];
    if (Math.min(...size) < 44) small.push([label,...size]);
    let crop = x < 0 || x >= innerWidth || y < 0 || y >= innerHeight;
    let local = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const rect = a.getBoundingClientRect(), style = getComputedStyle(a);
      if (style.overflowX !== 'visible' && (x < rect.left || x >= rect.right) ||
          style.overflowY !== 'visible' && (y < rect.top || y >= rect.bottom)) {
        crop = true;
        if (a.hasAttribute('data-local-scroll') || /(scroll|auto)/.test(style.overflow)) local = true;
      }
    }
    if (crop) {
      (local ? scroll : offstage).push(label);
      continue;
    }
    const front = document.elementFromPoint(x,y);
    if (!el.contains(front)) misses.push([label,front?.closest('button')?.innerText.slice(0,16) || front?.tagName]);
    tested.push(size);
    if (el.matches('[data-guide=dantian],[data-guide^=meridian-][aria-pressed],[data-pulse-gate],[data-pulse-point]')) {
      for (const [peer,b] of flow) {
        const area = Math.max(0, Math.min(r.right,b.right) - Math.max(r.left,b.left)) *
          Math.max(0, Math.min(r.bottom,b.bottom) - Math.max(r.top,b.top));
        if (area >= 4) contacts.push([peer,label,round(area)]);
      }
      flow.push([label,r]);
    }
  }
  if (!outside) for (const e of root.querySelectorAll('*')) {
    const filter = getComputedStyle(e).backdropFilter;
    if (filter !== 'none' && e.offsetWidth * e.offsetHeight > innerWidth * innerHeight / 4) blur.push(filter);
  }
  const de = document.documentElement;
  const words = outside ? '' : (root.querySelector('.scene-stage') ?? root).innerText;
  const jargon = words.match(/\b(?:Lv\.?|JSON|API|SDK|UI|ID|HP|BUFF|DPS|DBG|FPS|AI|UUID|RTS|AVG)\b|账本|数据结构|状态机|布尔值|回调|序列化|内存地址|黑盒/ig);
  return {
    viewport:[innerWidth,innerHeight], overflow:[de.scrollWidth - de.clientWidth,de.scrollHeight - de.clientHeight],
    tested:tested.length, hits:tested.length - misses.length,
    min:tested.length ? [0,1].map(i => Math.min(...tested.map(r => r[i]))) : null,
    ...(misses.length && {misses}), ...(contacts.length && {contacts}),
    ...(scroll.length && {scroll}), ...(offstage.length && {offstage}), ...(small.length && {small}),
    ...(blur.length && {blur}), ...(jargon && {jargon}),
  };
}

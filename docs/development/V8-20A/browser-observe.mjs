// Executed in Chromium, with no access to the app state. Count only the front
// surface: neither the underlying screen of a modal nor off-scroll text.
export function observe() {
  const doc = document.documentElement;
  const dialogs = [...document.querySelectorAll('dialog[open]')];
  const root = dialogs.reverse().find(el => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.x + b.width/2, b.y + b.height/2));
  }) ?? document.body;
  const round = n => Math.round(n * 10) / 10;
  const dimensions = b => [b.left,b.top,b.width,b.height].map(round);
  const rect = el => el.getBoundingClientRect();
  const alpha = color => color === 'transparent' || /, 0\)$/.test(color) ? 0 : 1;
  const full = { left:0,top:0,right:innerWidth,bottom:innerHeight };
  const cache = new Map();
  function limits(el) {
    if (!el || el === root || root === document.body && el === document.body) return full;
    if (cache.has(el)) return cache.get(el);
    const b = rect(el), s = getComputedStyle(el), result = { ...limits(el.parentElement) };
    if (s.overflowX !== 'visible') {
      result.left = Math.max(b.left,result.left);
      result.right = Math.min(b.right,result.right);
    }
    if (s.overflowY !== 'visible') {
      result.top = Math.max(b.top,result.top);
      result.bottom = Math.min(b.bottom,result.bottom);
    }
    cache.set(el,result);
    return result;
  }
  const painted = el => {
    for (let p=el; p && p!==root; p=p.parentElement) {
      const a = p.parentElement;
      if (a?.tagName==='DETAILS' && !a.open && p.tagName!=='SUMMARY') return false;
    }
    return el.checkVisibility({opacityProperty:true,visibilityProperty:true});
  };
  const inRect = (b,x,y) => x>=b.left && x<b.right && y>=b.top && y<b.bottom;
  const center = (b,limit) => inRect(limit,b.left + b.width/2,b.top + b.height/2);
  const label = el => (el.getAttribute('aria-label') || el.innerText || el.tagName).replace(/\s+/g,'').slice(0,20);
  const control = 'button:enabled,select:enabled,summary,[role=button][tabindex]';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const chars = [], range = document.createRange();
  for(let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || p.closest('script,style,template,noscript') || (p.tagName==='DETAILS' && !p.open) || !painted(p) || !alpha(getComputedStyle(p).color)) continue;
    const limit = limits(p);
    let i=0;
    for (const c of n.data) {
      const start=i;
      i+=c.length;
      if (/\s/u.test(c)) continue;
      range.setStart(n,start);
      range.setEnd(n,i);
      const b=range.getBoundingClientRect();
      if (b.width>0 && b.height>0 && center(b,limit)) chars.push(c);
    }
  }
  const problems = [], tags = [], tones = [0,0,0,0];
  let boxes=0, panels=0, checked=0, hits=0, smallest=Infinity, gold=0, roundControls=0;
  for(const el of [root,...root.querySelectorAll('*')]) {
    if (!(el instanceof HTMLElement) || !painted(el)) continue;
    const b=rect(el);
    const limit=el===root?full:limits(el.parentElement);
    if (!b.width || !b.height || !center(b,limit)) continue;
    const style = getComputedStyle(el);
    const tone = ['number','gain','cost','action'].indexOf(el.dataset.rule);
    if (tone!==-1) {
      tones[tone]++;
      const expected = ['rgb(240, 196, 117)','rgb(111, 216, 180)','rgb(229, 115, 104)'][tone];
      if (expected && expected!==style.color) problems.push(['tone',label(el),expected,style.color]);
      if (!tone && Number(style.fontWeight)<600) problems.push(['weight',label(el),style.fontWeight]);
      if (tone===3 && parseFloat(style.borderTopLeftRadius)===0) problems.push(['action',label(el)]);
    }
    if (b.width>=22 && b.height>=16 &&
        ['Left','Right','Top','Bottom'].every(side => parseFloat(style['border'+side+'Width'])>0 && alpha(style['border'+side+'Color']))) {
      const r=style.borderTopLeftRadius;
      const percent = r.endsWith('%') ? parseFloat(r) : parseFloat(r)*100/Math.min(b.width,b.height);
      if (percent>=45) roundControls++;
      else {
        boxes++;
        if (!el.closest('button,summary,[role=button],select,input')) panels++;
      }
    }
    if(el.classList.contains('glow-gold-ready')) gold++;
    if (el.matches(control) && !el.closest('[inert]')) {
      const target=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      checked++;
      smallest=Math.min(smallest,b.width,b.height);
      if (el.contains(target)) hits++;
      else problems.push(['covered',label(el),target?.classList?.value?.slice(0,50),...dimensions(b)]);
    }
  }
  // Only count controls whose centers are inside the visible surface.
  for (const [id,sel] of Object.entries({
    '十二正经':'[data-inner-layer=regular]', '奇经八脉':'[data-inner-layer=extraordinary]',
    '溢灵淬体':'[data-guide=meridian-temper]', '十二星宿':'[data-palace=constellations]',
    '虚空星孔':'[data-star-action=cores]', '十二法则':'[data-star-action=laws]',
    '跨系融合':'[data-palace=hybrid]', '外垣辅星':'[data-palace=outer]',
    '本命位':'[aria-label=空本命槽]', '套装筛选':'[data-guide=gear-sets]',
  })) if ([...root.querySelectorAll(sel)].some(e=>painted(e) && center(rect(e),limits(e.parentElement)))) tags.push(id);
  const overflow = [doc.scrollWidth-innerWidth,doc.scrollHeight-innerHeight];
  if (overflow.some(d=>d>1)) problems.push(['overflow',...overflow]);
  if (root!==document.body && (rect(root).left<-.5 || rect(root).right>innerWidth+.5 || rect(root).bottom>innerHeight+.5 || rect(root).top<-.5))
    problems.push(['dialog',...dimensions(rect(root))]);
  const words=chars.join('');
  for (const text of ['剑格绑定','剑意残卷','合击','登峰改招']) if (words.includes(text)) tags.push(text);
  const latin=[...new Set(words.match(/[a-zA-Z]+/g)||[])];
  return { chars:chars.length, boxes, panels, roundControls, checked, hits, min:round(smallest), gold, tones, tags, ...(latin.length && {latin}),
    ...(root!==document.body && { sheet:root.dataset.sheet||'glossary',bounds:dimensions(rect(root)) }),
    ...(problems.length && {problems}), words };
}

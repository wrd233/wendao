// Pure optical/geometry audit of the rendered production scene. Do not alter styles,
// scroll for the camera, stop animations, or inspect React state.
export function measure() {
  const root = document.querySelector('[data-scene].game-scene')
  if (!root || document.querySelector('dialog[open]')) throw Error('Expected an unobscured daily scene')
  const width = innerWidth, height = innerHeight
  const all = [root, ...root.querySelectorAll('*')]
  const style = new Map(all.map(e => [e, getComputedStyle(e)]))
  const px = parseFloat
  const geom = new Map()
  const visible = e => {
    if (geom.has(e)) return geom.get(e)
    const p = e === root ? {l: 0, r: width, t: 0, b: height, opacity: 1} : visible(e.parentElement)
    const s = style.get(e)
    const opacity = p.opacity * Number(s.opacity)
    let {l, t, r, b} = p
    if (e !== root) {
      const a = e.parentElement, parentStyle = style.get(a)
      const box = a.getBoundingClientRect()
      if (parentStyle.overflowX !== 'visible') {
        l = Math.max(l, box.left)
        r = Math.min(r, box.right)
      }
      if (parentStyle.overflowY !== 'visible') {
        t = Math.max(t, box.top)
        b = Math.min(b, box.bottom)
      }
    }
    const box = {l, t, r, b, opacity, ok: s.visibility === 'visible' && s.display !== 'none' &&
      opacity > .05 && r > l && b > t}
    geom.set(e, box)
    return box
  }
  function inside(rect, clip) {
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
    return rect.width > 0 && rect.height > 0 && x >= clip.l && x < clip.r && y >= clip.t && y < clip.b
  }
  const alpha = color => color === 'transparent' ? 0 :
    color.startsWith('rgba(') ? px(color.split(',').at(-1)) : 1
  const name = e => e.classList[0] || e.getAttribute('role') || e.tagName.toLowerCase()
  const tag = e => e.getAttribute('aria-label') || e.innerText?.replace(/\s/g, '').slice(0, 14) || name(e)
  const boxes = [], cards = [], cells = [], misses = [], small = [], cycling = [], clipped = []
  const cues = {}, actionLoops = new Set()
  let text = '', charsInFlow = 0, checked = 0, minTouch = Infinity
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = new Range()
  for (let n; (n = walker.nextNode()); ) {
    const e = n.parentElement, clip = visible(e)
    if (!clip.ok || e.closest('title,desc,script,style,noscript')) continue
    if (alpha(style.get(e).color) <= .05) continue
    let i = 0
    for (const char of n.data) {
      const start = i
      i += char.length
      if (/\s/u.test(char)) continue
      range.setStart(n, start)
      range.setEnd(n, i)
      const rect = range.getBoundingClientRect()
      if (rect.width && rect.height) charsInFlow++
      if (inside(rect, clip)) text += char
    }
  }
  for (const e of all) {
    const clip = visible(e), s = style.get(e)
    if (!clip.ok || !(e instanceof HTMLElement)) continue
    const rect = e.getBoundingClientRect()
    if (!inside(rect, clip)) continue
    const {x, y, width: w, height: h} = rect
    const label = name(e)
    if (e.dataset.craftCue) cues[e.dataset.craftCue] = (cues[e.dataset.craftCue] ?? 0) + 1
    if (e.matches('button:enabled,summary,select:enabled,[role=button][tabindex]') && !e.closest('[inert]')) {
      const hit = document.elementFromPoint(x + w / 2, y + h / 2)
      checked++
      if (!e.contains(hit)) misses.push([tag(e), name(hit ?? document.body)])
      minTouch = Math.min(minTouch, w, h)
      if (Math.min(w, h) < 43.99) small.push([tag(e), Math.floor(w * 10) / 10, Math.floor(h * 10) / 10])
      if (rect.left < clip.l - 1 || rect.right > clip.r + 1 || rect.top < clip.t - 1 || rect.bottom > clip.b + 1)
        clipped.push(tag(e))
    }
    // The playfield's 25/36 interactive cells are gameplay, not nested cards.
    if (e.matches('[data-guide^="cave-cell-"]')) cells.push(e.dataset.guide)
    if (e.closest('[data-guide^="cave-cell-"]') || w < 36 || h < 24 ||
      !(e.innerText?.trim() || e.matches('button,input,select,[role=button]') ||
        e.querySelector('button,input,select,[role=button]'))) continue
    const radius = Math.min(...['TopLeft','TopRight','BottomLeft','BottomRight'].map(k => {
      const value = s['border' + k + 'Radius']
      return value.endsWith('%') ? px(value) * Math.min(w, h) / 100 : px(value)
    }))
    if (radius >= Math.min(w, h) * .48) continue
    const border = ['Top', 'Right', 'Bottom', 'Left'].every(d =>
      px(s['border' + d + 'Width']) >= .5 && alpha(s['border' + d + 'Color']) * clip.opacity >= .06)
    const outline = px(s.outlineWidth) >= .5 && alpha(s.outlineColor) * clip.opacity >= .06
    if (border || outline) boxes.push(label)
    // Painted slabs are reported separately so dropping only a 1px line cannot
    // masquerade as removing a solid info card. Don't double-count its border.
    else if (w >= 72 && h >= 36 && w * h < width * height * .70 &&
      (alpha(s.backgroundColor) * clip.opacity >= .20 ||
       (/gradient/.test(s.backgroundImage) && (s.backgroundImage.match(/rgba?\([^)]+\)/g) ?? [])
         .filter(color => alpha(color) * clip.opacity >= .20).length >= 2))) cards.push(label)
  }
  for (const a of root.getAnimations({subtree: true})) {
    if (a.playState !== 'running' || a.effect?.getTiming().iterations !== Infinity) continue
    const target = a.effect.target
    if (target && style.has(target) && inside(target.getBoundingClientRect(), visible(target))) {
      const button = target.closest('button')
      cycling.push([a.animationName ?? a.id, name(target), button?.classList[0] ?? ''])
      if (button && !button.disabled) actionLoops.add(button)
    }
  }
  const doc = document.documentElement
  return {
    viewport: [width, height], dpr: devicePixelRatio, power: doc.dataset.inkPower,
    scene: root.dataset.scene, text, chars: Array.from(text).length, charsInFlow,
    per100k: +(Array.from(text).length * 100000 / (width * height)).toFixed(2),
    panels: boxes.length + cards.length, boxes, cards, cells: cells.length, cycling,
    actionLoops: [...actionLoops].map(tag), cues,
    checked, minTouch: Number.isFinite(minTouch) ? Math.floor(minTouch * 10) / 10 : null,
    small, clipped, misses,
    overflow: [doc.scrollWidth - doc.clientWidth, doc.scrollHeight - doc.clientHeight],
    jargon: text.match(/[A-Za-z]+|黑科技|模块|接口|调试|占位符|冷启动|像素|组件|测试用/g) || [],
  }
}

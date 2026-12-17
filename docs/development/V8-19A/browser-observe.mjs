import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { join } from 'node:path'

// Inspect the actual interactive plane, not controls under an open modal.
// The previous campaign's CDP observer already measures audio and drags.
function geometry() {
  const doc = document.documentElement
  const stage = document.querySelector('[data-avg=stage][open]') ||
    document.querySelector('dialog.ad-sheet[open]') || document.querySelector('[data-appraisal]') ||
    document.querySelector('.market-hall')
  const round = n => Math.round(n * 100) / 100
  const bad = {}
  const flag = (tag, value) => (bad[tag] ??= []).push(value)
  const label = el => (el.getAttribute('aria-label') || el.innerText || el.className || el.tagName)
    .replace(/\s+/g, ' ').slice(0, 24)
  const own = !stage.matches('.market-hall')
  const selector = own ? 'button:enabled,summary,input:enabled,select:enabled,[role=button][tabindex]' :
    '[data-market-tab],.hall-ferry'
  const terms = /[a-z]+|账本|哈希|幂等|状态机|回执|随机种子|风控|落盘|序列化|触发器|倍率区/ig
  const visible = el => el.checkVisibility({visibilityProperty:true}) && !el.closest('[inert]')
  const hunt = own ? stage.innerText + '\n' + [...stage.querySelectorAll('[aria-label]')]
    .filter(visible).map(el => el.getAttribute('aria-label')).join('\n') :
    stage.querySelector('.hall-ferry')?.innerText ?? ''
  const jargon = hunt.match(terms)
  if (jargon) flag('jargon', jargon)
  if (doc.scrollWidth > innerWidth || doc.scrollHeight > innerHeight) flag('overflow', [doc.scrollWidth, doc.scrollHeight])
  let checked = 0, hits = 0, min = Infinity, scrollable = 0
  for (const el of stage.querySelectorAll(selector)) {
    if (!visible(el)) continue
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const box = [r.x, r.y, r.width, r.height].map(round)
    let scroll = false
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const p = a.getBoundingClientRect(), css = getComputedStyle(a)
      if ((/auto|scroll/.test(css.overflowX) && (r.x < p.x - .5 || r.right > p.right + .5)) ||
          (/auto|scroll/.test(css.overflowY) && (r.y < p.y - .5 || r.bottom > p.bottom + .5))) {
        scroll = true
        break
      }
    }
    if (scroll) { scrollable++; continue }
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    if (el.matches('[data-over=true]') && hit?.closest('[data-held=true]')) continue
    if (r.left < -.5 || r.top < -.5 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5)
      flag('outside', [label(el), box])
    min = Math.min(min, r.width, r.height)
    if (Math.min(r.width, r.height) < 43.995) flag('small', [label(el), box])
    checked++
    if (el.contains(hit)) hits++
    else flag('covered', [label(el), box, hit?.className?.toString().slice(0, 36)])
  }
  let lastBadge
  const growth = [...stage.querySelectorAll('[data-growth]')].filter(el => visible(el) && el.innerText).map(el => {
    const css = getComputedStyle(el), t = el.innerText
    const clipped = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
    if (clipped) flag('clipped-growth', t)
    const box = el.getBoundingClientRect(), cell = el.closest('[data-relic]').getBoundingClientRect()
    const spare = round(Math.min(box.left - cell.left,cell.right - box.right))
    const leftGap = lastBadge && round(box.left - lastBadge.right)
    lastBadge = box
    return {text: t, px: round(parseFloat(css.fontSize)), clipped, width:round(box.width), spare, leftGap}
  })
  let estimate
  const note = stage.querySelector('.ad-abacus .ad-note')
  if (note?.textContent.startsWith('估总价') && !stage.dataset.beat) {
    const line = note.parentElement
    const title = selector => line.querySelector(selector + ' small').textContent
    const rows = [...line.children].map(el => el.getBoundingClientRect())
    const gap = round(Math.min(...rows.slice(1).map((r,i) => r.left - rows[i].right)))
    const margin = round(Math.min(rows[0].left, innerWidth - rows.at(-1).right))
    estimate = {base:title('.ad-base'),eye:title('.ad-eye'),price:note.innerText,gap,margin}
    if (margin < 0 || gap < 0 || line.scrollWidth > line.clientWidth + 1) flag('forecast', estimate)
  }
  let halo
  const light = stage.querySelector('[data-spotlight]')
  if (light && !stage.querySelector('[data-held=true]')) {
    const n = Number(stage.dataset.tutorial)
    const targets = ['', '.ad-hand', '[data-hammer]', '[data-relic]',
      stage.querySelector('[data-finish-step]') ? '.ad-shelf,.ad-abacus' : '[data-spell-id=recolor]']
    const boxes = [...stage.querySelectorAll(targets[n])].map(el => el.getBoundingClientRect())
    const f = light.getBoundingClientRect()
    const gaps = [
      Math.min(...boxes.map(b => b.left)) - f.left, f.right - Math.max(...boxes.map(b => b.right)),
      Math.min(...boxes.map(b => b.top)) - f.top, f.bottom - Math.max(...boxes.map(b => b.bottom)),
    ].map(round)
    halo = {step:n, gaps, count:boxes.length}
    if (!boxes.length || Math.min(...gaps) < -1 || Math.max(...gaps) > 14) flag('spot', gaps)
  }
  return {
    size:[innerWidth,innerHeight], power:doc.dataset.inkPower, checked, hits, min:Number.isFinite(min) ? round(min) : null,
    ...(estimate && {estimate}), ...(scrollable && {scrollable}), ...(halo && {halo}), ...(growth.length > 0 && {growth}),
    ...(Object.keys(bad).length && {bad}),
  }
}

function monitor() {
  const probe = window.marketProbes
  const begin = probe.begin, end = probe.end
  const tags = []
  probe.begin = () => { tags.length = 0; begin() }
  probe.end = () => ({...end(), tags:[...tags]})
  new MutationObserver(mutations => {
    if (!probe.active) return
    for (const {target} of mutations) {
      if (!target.matches('[data-appraisal]')) continue
      const d = target.dataset, i = Number(d.sequence)
      if (!d.beat || i === tags.at(-1)?.seq) continue
      tags.push({seq:i, kind:d.beatKind, card:d.beatCard, seat:d.beatSeat, target:d.beatTarget})
    }
  }).observe(document.body, {subtree:true, attributes:true, attributeFilter:['data-beat','data-sequence']})
  // Pointer-up to React's public selection attribute. Not a measurement of
  // human perception or an estimate of GPU presentation time.
  const samples = []
  let last
  document.addEventListener('pointerup', e => {
    const card = e.target.closest('[data-good]')
    last = card && e.isTrusted ? {id:card.dataset.good, pointer:e.pointerType, t:performance.now()} : null
  }, true)
  new MutationObserver(mutations => {
    if (!last || !mutations.some(m => m.target.matches('[data-appraisal]'))) return
    samples.push({id:last.id, pointer:last.pointer, ms:Math.round((performance.now() - last.t) * 10) / 10})
    last = null
  }).observe(document.body, {subtree:true, attributes:true, attributeFilter:['data-ids']})
  probe.selection = () => samples.splice(0)
}

// Read pixels from the very JPEG retained in the report. The 90th/10th
// luminance quantiles over the printed numeral account for ink, paper,
// edge antialiasing and actual composition. This is NOT a WCAG rating.
async function measureFaces(base64) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
  const image = await createImageBitmap(new Blob([bytes], {type:'image/jpeg'}))
  const canvas = new OffscreenCanvas(image.width, image.height)
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  ctx.drawImage(image, 0, 0)
  image.close()
  const linear = v => v < 11 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4
  const round = n => Math.round(n * 100) / 100
  return [...document.querySelectorAll('[data-good]')].map(el => {
    const r = el.getBoundingClientRect(), digit = el.querySelector('.lp-number')
    const b = digit.getBoundingClientRect()
    const colors = ctx.getImageData(b.x, b.y, b.width, b.height).data
    const levels = []
    for (let i = 0; i < colors.length; i += 4) {
      levels.push(.2126 * linear(colors[i]) + .7152 * linear(colors[i+1]) + .0722 * linear(colors[i+2]))
    }
    levels.sort((a,b) => a-b)
    const q = p => levels[Math.floor(levels.length * p)]
    const hits = [[.5,.5],[.15,.15],[.85,.15],[.15,.85],[.85,.85]]
      .filter(([u,v]) => el.contains(document.elementFromPoint(r.x + r.width*u, r.y + r.height*v))).length
    const font = selector => round(parseFloat(getComputedStyle(el.querySelector(selector)).fontSize))
    return {
      id:el.dataset.good, suit:el.dataset.suit, rank:Number(el.dataset.rank),
      text:digit.textContent, corner:el.querySelector('.lp-corner').textContent,
      honor:el.querySelector('.lp-honor')?.textContent, mark:!!el.querySelector('.lp-sigil'),
      pigment:getComputedStyle(el.querySelector('.lp-card')).getPropertyValue('--suit').trim(),
      size:[r.width,r.height].map(round), px:font('.lp-number'), titlePx:font('.lp-title'),
      hits, contrast:round((q(.9)+.05)/(q(.1)+.05)),
    }
  })
}

export async function observe(io) {
  const {page, photo, info} = io
  await page.evaluate(monitor)
  io.record = async (name, delay = 270) => {
    if (delay) await wait(delay)
    const g = await page.evaluate(geometry)
    const s = {...await photo(name), ...g}
    assert.deepEqual(s.size,[info.width,info.height])
    info.screens.push(s)
    console.log(s.name,JSON.stringify(s.bad || ''))
    if (name === 'hand-rank') {
      const jpeg = await readFile(join(io.dir, s.name))
      const faces = await page.evaluate(measureFaces, jpeg.toString('base64'))
      assert.equal(faces.length,8)
      io.step('faces',{faces})
    }
    return s
  }
}

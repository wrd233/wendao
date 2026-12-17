import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

// Only the top, interactive plane. Report clipped scrollers separately;
// targets behind a modal are deliberately inaccessible.
function geometry() {
  const doc = document.documentElement
  const stage = document.querySelector('[data-avg=stage][open]') ||
    document.querySelector('dialog.ad-sheet[open]') || document.querySelector('[data-appraisal]') || document.querySelector('.market-hall')
  const round = n => Math.round(n * 100) / 100
  const bad = {}
  const flag = (tag, value) => (bad[tag] ??= []).push(value)
  let checked = 0, hits = 0, min = Infinity, clipped = 0, hidden = 0, held = 0
  const jargon = stage.innerText.match(/\b(?:Balatro|Joker|Chips|Mult|RNG|Blind|Boss|Shop|Buff|NaN|Infinity|undefined|JSON|API|UI|HUD)\b|账本|哈希|幂等|状态机|回执|随机种子|风控|落盘|序列化/ig)
  if (jargon) flag('jargon', jargon)
  if (doc.scrollWidth > innerWidth || doc.scrollHeight > innerHeight)
    flag('overflow', [doc.scrollWidth, doc.scrollHeight])
  const label = el => (el.getAttribute('aria-label') || el.innerText || el.className || el.tagName)
    .replace(/\s+/g, ' ').slice(0, 22)
  const existing = stage.matches('.market-hall')
  const selector = existing ? '[data-market-tab],.hall-ferry' :
    'button:enabled,summary,input:enabled,select:enabled,[role=button][tabindex]'
  for (const el of stage.querySelectorAll(selector)) {
    if (!el.checkVisibility({visibilityProperty: true}) || el.closest('[inert]')) continue
    const rect = el.getBoundingClientRect()
    const {x, y, width, height} = rect
    if (!width || !height) continue
    const box = [x, y, width, height].map(round)
    let scroll = false
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const r = a.getBoundingClientRect(), css = getComputedStyle(a)
      if ((/auto|scroll/.test(css.overflowX) && (x < r.x - .5 || rect.right > r.right + .5)) ||
          (/auto|scroll/.test(css.overflowY) && (y < r.y - .5 || rect.bottom > r.bottom + .5))) {
        scroll = true
        if (rect.bottom < r.y || rect.y > r.bottom || rect.right < r.x || rect.x > r.right) hidden++
        else clipped++
        break
      }
    }
    if (scroll) continue
    const hit = document.elementFromPoint(x + width / 2, y + height / 2)
    if (el.matches('[data-over=true]') && hit?.closest('[data-held=true]')) { held++; continue }
    if (x < -.5 || y < -.5 || rect.right > innerWidth + .5 || rect.bottom > innerHeight + .5)
      flag('outside', [label(el), box])
    min = Math.min(min, width, height)
    if (Math.min(width, height) < 43.99) flag('small', [label(el), box])
    checked++
    if (el.contains(hit)) hits++
    else flag('covered', [label(el), box, hit?.className?.toString().slice(0, 40)])
  }
  let halo
  const bright = stage.querySelector('[data-spotlight]')
  if (bright && !held) {
    const n = Number(stage.dataset.tutorial)
    const targets = [null, '[data-good="jade-1"],[data-good="jade-2"]', '[data-hammer]', '[data-relic]', '.ad-practice']
    const boxes = [...stage.querySelectorAll(targets[n])].map(el => el.getBoundingClientRect())
    const f = bright.getBoundingClientRect()
    const gaps = [
      Math.min(...boxes.map(b => b.left)) - f.left, f.right - Math.max(...boxes.map(b => b.right)),
      Math.min(...boxes.map(b => b.top)) - f.top, f.bottom - Math.max(...boxes.map(b => b.bottom)),
    ].map(round)
    halo = {step: n, gaps, count: boxes.length}
    if (Math.min(...gaps) < -1 || Math.max(...gaps) > 14) flag('spot', gaps)
  }
  return {
    ...(halo && {halo}), size: [innerWidth, innerHeight], power: doc.dataset.inkPower,
    hits, checked, min: Number.isFinite(min) ? round(min) : null,
    ...(clipped && {clipped}), ...(hidden && {hidden}), ...(held && {held}),
    ...(Object.keys(bad).length && {bad}),
  }
}

// Watch outputs, not game inputs. Read a copy of the one-channel inkSynth
// PCM after successful start. No microphone, synthesis or extra playback.
function observe() {
  const probes = {active: false}
  window.marketProbes = probes
  probes.begin = () => {
    probes.active = true
    probes.t0 = performance.now()
    probes.beats = []
    probes.audio = []
    probes.animations = new Set()
    const ticks = () => {
      if (!probes.active) return
      const stage = document.querySelector('[data-appraisal]')
      for (const a of stage?.getAnimations({subtree: true}) ?? []) {
        const n = a.animationName
        if (n && a.playState === 'running') probes.animations.add(n)
      }
      requestAnimationFrame(ticks)
    }
    requestAnimationFrame(ticks)
  }
  const source = AudioBufferSourceNode.prototype
  const start = source.start
  source.start = function (...args) {
    const result = start.apply(this, args)
    const b = this.buffer
    if (probes.active && b?.numberOfChannels === 1 && !this.loop) {
      probes.audio.push({t: Math.round(performance.now() - probes.t0),
        hz: b.sampleRate, samples: b.getChannelData(0).slice(0, 4096)})
    }
    return result
  }
  new MutationObserver(mutations => {
    if (!probes.active) return
    for (const {target} of mutations) {
      if (!target.matches('[data-appraisal]')) continue
      const beat = target.dataset.beat, seq = Number(target.dataset.sequence)
      if (!beat || seq === probes.beats.at(-1)?.seq) continue
      probes.beats.push({t: Math.round(performance.now() - probes.t0), name: beat, seq, points: Number(target.dataset.score)})
    }
  }).observe(document.body, {subtree: true, attributes: true, attributeFilter: ['data-beat', 'data-sequence']})
  probes.end = () => {
    probes.active = false
    const ms = Math.round(performance.now() - probes.t0)
    // Dominant bin of the first 4096 samples before the synth's small
    // playback-rate variation. Analysis runs only after the hammer.
    const tones = probes.audio.map(({t, hz, samples}) => {
      const n = samples.length
      let best = 0, freq = 0
      for (let bin = Math.ceil(100 * n / hz); bin <= 4000 * n / hz; bin++) {
        const k = 2 * Math.cos(bin * Math.PI * 2 / n)
        let a = 0, b = 0
        for (let i = 0; i < n; i++) {
          const next = samples[i] + a * k - b
          b = a
          a = next
        }
        const energy = a * a + b * b - k * a * b
        if (energy > best) { best = energy; freq = Math.round(bin * hz / n) }
      }
      return [t, freq]
    })
    return {ms, beats: probes.beats, tones, animations: [...probes.animations]}
  }
}

export async function instruments(io) {
  const {at, page, photo, info, phone, step} = io
  await page.evaluate(observe)
  io.record = async (id, delay = 280) => {
    if (delay) await wait(delay)
    const geom = await page.evaluate(geometry)
    const s = {...await photo(id), ...geom}
    assert.deepEqual(s.size, [info.width, info.height])
    info.screens.push(s)
    console.log(s.name, JSON.stringify(s.bad || ''))
    return s
  }
  const cdp = await page.context().newCDPSession(page)
  const point = async selector => at(selector).evaluate(el => {
    const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2
    if (!el.contains(document.elementFromPoint(x, y))) throw Error('unreachable: ' + el.innerText)
    return {x, y}
  })
  io.drag = async (from, to, held) => {
    const scroll = () => page.evaluate(() => [scrollX, scrollY, document.querySelector('[data-appraisal]').scrollTop])
    const before = await scroll()
    const a = await point('[data-relic="' + from + '"]'), b = await point('[data-relic="' + to + '"]')
    const emit = (type, p) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: p ? [{...p, id: 1, radiusX: 4, radiusY: 4}] : [],
    })
    if (phone) {
      await emit('touchStart', a)
      for (let i = 1; i <= 8; i++) await emit('touchMove', {
        x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 + 6 * Math.sin(i * Math.PI / 8),
      })
    } else {
      await page.mouse.move(a.x, a.y)
      await page.mouse.down()
      await page.mouse.move(b.x, b.y, {steps: 8})
    }
    if (held) await io.record(held, 80)
    if (phone) await emit('touchEnd')
    else await page.mouse.up()
    info.gestures++
    const after = await scroll()
    assert.deepEqual(after, before)
    step('drag', {from, to, start: [a.x, a.y], end: [b.x, b.y], before, after})
  }
}

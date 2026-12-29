// A fixed ink wash behind the fighters. Built once per terrain/resolution,
// never consuming the combat stream or using a per-frame random source.
type Pen = CanvasRenderingContext2D


// Distant wash, deep water, glints of light. One palette for each real domain.
const pigments = [
  ['#96bea4', '#103b39', '#ffdf94'], ['#cf9177', '#44272a', '#ffad67'],
  ['#a0c8d7', '#123247', '#e3f8ff'], ['#a6b879', '#183930', '#e3e794'],
  ['#b4afa5', '#283036', '#ffe4ad'], ['#aaaada', '#222c48', '#dddafa'],
  ['#c7a0b6', '#352139', '#ffa974'], ['#a0b4c9', '#162d3c', '#a4f4e7'],
  ['#7cc3ce', '#093b48', '#fff2c6'], ['#95b1ae', '#11363c', '#ffbc7d'],
  ['#e7b383', '#45312a', '#ffcd7e'], ['#8badda', '#162844', '#e7efff'],
  ['#c7b891', '#313b2a', '#ffdc84'], ['#c6c6b8', '#1d383c', '#ffedbd'],
]

function ink(c: Pen, path: string, color: string) {
  c.fillStyle = color
  c.fill(new Path2D(path))
}

export function glow(c: Pen, x: number, y: number, radius: number, color: string) {
  const wash = c.createRadialGradient(x, y, 0, x, y, radius)
  wash.addColorStop(0, color)
  wash.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = wash
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function pagoda(c: Pen, x: number, y: number, k: number, light: string) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  c.fillStyle = '#0c2226'
  c.fillRect(-1, -89, 2, 34)
  for (let i = 0; i < 5; i++) {
    c.save()
    c.translate(0, -i * 14)
    c.scale(1 - i * .12, 1)
    ink(c, 'M-15 0V-10L-21-9Q-27-8-31-16Q-24-10-15-14L0-22L15-14Q24-10 31-16Q27-8 21-9L15-10V0Z', '#0a2125')
    c.fillStyle = light + 'c5'
    for (const pane of [-9, -5, 2, 8]) c.fillRect(pane, -9, 2, 4)
    c.restore()
  }
  c.restore()
}

function pine(c: Pen, x: number, y: number, height: number, shade: string, roll: () => number) {
  c.fillStyle = shade
  c.fillRect(x - height * .02, y - height, height * .04, height)
  for (let j = 0; j < 9; j++) {
    const crown = y - height * (1 - j * .092)
    const r = height * (.045 + j * .025)
    c.beginPath()
    c.moveTo(x, crown - r * .65)
    c.lineTo(x - r, crown + r * .36)
    for (let i = 0; i <= 8; i++) {
      c.lineTo(x - r + i * r / 4, crown + r * (.2 + roll() * .48))
    }
    c.lineTo(x + r, crown + r * .36)
    c.fill()
  }
}

function lantern(c: Pen, x: number, y: number, tone: string) {
  c.save()
  c.translate(x, y)
  glow(c, 0, -24, 39, tone + '54')
  ink(c, 'M-13 0L-10-5H-5L-3-14L-8-17V-30L-15-29Q-6-33-4-36L0-43L4-36Q6-33 15-29L8-30V-17L3-14L5-5H10L13 0Z', '#091d1f')
  c.fillStyle = tone
  c.fillRect(-5, -28, 4, 9)
  c.fillRect(1, -28, 4, 9)
  c.restore()
}

export function washLandscape(canvas: HTMLCanvasElement, domain: number) {
  const c = canvas.getContext('2d', { alpha: false })
  if (!c) return
  const ratio = canvas.width / canvas.height
  const FIELD_W = Math.max(480, 480 * ratio)
  const FIELD_H = FIELD_W / ratio
  const center = FIELD_W / 2
  const water = Math.round(FIELD_H * .32)
  const shore = FIELD_H - 480
  c.setTransform(canvas.width / FIELD_W, 0, 0, canvas.height / FIELD_H, 0, 0)
  let seed = domain * 1021
  const roll = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const [mist, deep, light] = pigments[domain - 1] ?? pigments[0]
  const sky = c.createLinearGradient(0, 0, 0, FIELD_H)
  sky.addColorStop(0, deep)
  sky.addColorStop(.17, mist)
  sky.addColorStop(.34, deep)
  sky.addColorStop(.65, deep)
  sky.addColorStop(1, '#081b22')
  c.fillStyle = sky
  c.fillRect(0, 0, FIELD_W, FIELD_H)
  const moon = FIELD_W * (.27 + (domain % 3) * .046)
  c.save()
  c.translate(0, Math.max(0, water - 154))
  glow(c, moon, 59, 150, light + '70')
  c.fillStyle = light
  c.beginPath()
  c.arc(moon, 60, 29, 0, Math.PI * 2)
  c.fill()

  // Layered mountain silhouettes. Knife edges and soft grain are both static.
  for (let band = 0; band < 5; band++) {
    const wash = c.createLinearGradient(0, 15, 0, 115 + band * 12)
    wash.addColorStop(0, '#071c21' + ['5c', '7c', '9a', 'be', 'eb'][band])
    wash.addColorStop(1, band < 3 ? mist + '22' : deep)
    c.fillStyle = wash
    c.beginPath()
    c.moveTo(0, 162)
    let rise = 0
    for (let x = 0; x <= FIELD_W; x += 2) {
      rise = rise * .81 + (roll() - .5) * 8
      const slope = Math.abs(x - center) / center
      const ridge = 72 + band * 16 - slope * 66 + Math.sin(.021 * x + band * 2) * 17
        + Math.sin(.049 * x - band) * 8 + rise
      c.lineTo(x, ridge)
    }
    c.lineTo(FIELD_W, 162)
    c.fill()
  }

  // The tower sits above the far shore, reflected in small broken strokes below.
  const tower = FIELD_W * .81
  pagoda(c, tower, 103, .87, light)
  c.save()
  c.scale(FIELD_W / 800, 1)
  ink(c, 'M477 151 Q556 141 578 115L605 112 634 97 668 100 687 96 713 110 749 79 800 55 V165 Z', '#0d292cd1')
  c.restore()
  for (let i = 0; i < 48; i++) {
    const x = roll() * 210
    pine(c, x, 123 + x * .18, (1.07 - x / 265) * (30 + roll() * 72), '#081e22bb', roll)
    const r = roll() * 95
    pine(c, FIELD_W - r, 103 + r * .5, 20 + roll() * 46, '#091e22cf', roll)
  }
  for (let j = 0; j < 6; j++) {
    c.save()
    c.translate(center - 26 + j * 12, 51 - Math.sin(j) * 9 + j)
    c.scale(.45 + roll() * .56, .6 + roll() * .6)
    ink(c, 'M-9-3 Q-3-3 0 1 Q3-4 10-5 Q3-2 0 4Z', '#102629dd')
    c.restore()
  }
  c.restore()
  const surface = Math.max(115, water - 39)
  const pool = c.createLinearGradient(0, surface, 0, FIELD_H)
  pool.addColorStop(0, deep + '00')
  pool.addColorStop(.12, deep + 'ef')
  pool.addColorStop(.48, '#091d23b3')
  pool.addColorStop(1, '#051619d0')
  c.fillStyle = pool
  c.fillRect(0, surface, FIELD_W, FIELD_H - surface)
  for (let i = 0; i < 1650; i++) {
    const x = roll() * FIELD_W, y = surface + 18 + roll() * (FIELD_H - surface - 20)
    const gleam = Math.abs(x - moon) < 9 + roll() * (y - 60) * .35
    c.fillStyle = gleam && i % 3 === 0 ? light + '26' : i % 4 ? mist + '13' : '#07181a42'
    c.fillRect(x, y, roll() * (gleam ? 22 : 52), .45 + roll() * .8)
  }
  for (let i = 0; i < 140; i++) {
    c.fillStyle = light + '38'
    c.fillRect(tower + (roll() - .5) * (5 + i / 4), surface + 34 + i * .47, roll() * 9, .7)
  }
  // Fine directional marks along the waterline, kept unlike a combat tell.
  c.strokeStyle = light + '39'
  c.lineWidth = .9
  for (const r of [155, 164, 241]) {
    c.beginPath()
    c.ellipse(center, FIELD_H * .54, r, r * .77, 0, Math.PI * .14, Math.PI * .86)
    c.stroke()
  }
  c.save()
  c.translate(center, FIELD_H * .54)
  c.scale(1, .77)
  c.fillStyle = light + '50'
  for (let i = 0; i < 60; i++) {
    c.rotate(Math.PI / 30)
    if (i > 4 && i < 26) c.fillRect(156, 0, i % 5 ? 3 : 8, i % 5 ? .7 : 1.4)
  }
  c.restore()
  for (const sign of [1, -1]) {
    c.save()
    c.translate(0, shore)
    if (sign === -1) { c.translate(FIELD_W, 0); c.scale(-1, 1) }
    ink(c, 'M0 309L23 323 17 339 57 370 70 372 94 416 133 425 149 445 280 480H0Z', '#0a1c20d9')
    ink(c, 'M0 352L37 375 30 394 80 413 99 446 173 465 198 480H0Z', '#07171b')
    for (let i = 0; i < 26; i++) {
      const x = roll() * 90
      pine(c, x, 409 + x * .53, (96 - x) * (.3 + roll() * 1.3), '#071c1d', roll)
    }
    lantern(c, 89, 424, light)
    c.restore()
  }
  // Two frayed branches root the far mountain in the first edition's dark paper.
  c.save()
  c.translate(0, Math.max(0, water - 154))
  ink(c, 'M0 0L40 10 76 35 128 44 162 30 133 48 167 52 197 44 172 55 107 53 68 44 42 43 12 34 0 35Z', '#081d1ee8')
  for (let i = 0; i < 32; i++) {
    c.save()
    const x = 26 + roll() * 147
    c.translate(x, 33 + x * .126 + (roll() - .5) * 17)
    c.rotate(roll() * Math.PI)
    ink(c, 'M0 0Q4-7 18-5Q11 2 0 0Z', '#0b2524d4')
    c.restore()
  }
  c.restore()
  const vignette = c.createRadialGradient(center, FIELD_H * .5, 130, center, FIELD_H * .5, Math.hypot(center, FIELD_H / 2))
  vignette.addColorStop(0, '#03131600')
  vignette.addColorStop(1, '#021116a8')
  c.fillStyle = vignette
  c.fillRect(0, 0, FIELD_W, FIELD_H)
}

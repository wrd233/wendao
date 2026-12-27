// Node 24, sharp 0.35. Run with sheetName=/path/to/atlas.png arguments to
// recut selected batches, or no arguments to rebuild the dual-background proof.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { palette } from '../src/assets/unified/palette.ts'
const sharp = createRequire(import.meta.url)('sharp')
const root = 'public/art/unified'
const source = 'src/assets/unified'
const { sheets } = JSON.parse(readFileSync(root + '/art-prompts.json'))
const inputs = Object.fromEntries(process.argv.slice(2).map(arg => {
  const index = arg.indexOf('=')
  const name = arg.slice(0, index)
  if (index < 1 || !Object.hasOwn(sheets, name)) throw Error('Expected sheetName=path.png: ' + arg)
  return [name, arg.slice(index + 1)]
}))
for (const [first, second] of [['hero','res'], ['garden','herb'], ['pill','cur2']]) {
  if (Boolean(inputs[first]) !== Boolean(inputs[second])) throw Error('Supply both ' + first + ' and ' + second)
}
const sprites = new Map()
const filename = key => root + '/' + key + '.webp'
const ink = [53, 31, 17]
const rgba = (width, height) => ({ width, height, channels: 4 })
const transparent = { r: 0, g: 0, b: 0, alpha: 0 }
const blank = (w, h = w) => sharp({ create: { ...rgba(w, h), background: transparent } })

// Assign connected paint to cells, rather than cutting off overhanging tips
// at a fixed grid boundary. Suppress low-alpha fog left by the atlas model.
async function splitSheet(name, path) {
  const { columns, rows, cells } = sheets[name]
  const { data, info: { width: w, height: h } } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const seen = new Uint8Array(w * h)
  const queue = new Uint32Array(w * h)
  const regions = cells.map(() => [])
  const threshold = name === 'herb' ? 162 : 128
  for (let p = 0; p < seen.length; p++) {
    if (seen[p] || data[p * 4 + 3] < threshold) continue
    let size = 1, x0 = w, x1 = 0, y0 = h, y1 = 0
    queue[0] = p
    seen[p] = 1
    for (let i = 0; i < size; i++) {
      const q = queue[i], x = q % w, y = Math.floor(q / w)
      x0 = Math.min(x, x0); y0 = Math.min(y, y0)
      x1 = Math.max(x, x1); y1 = Math.max(y, y1)
      for (const r of [q - 1, q + 1, q - w, q + w]) {
        if (!seen[r] && data[r * 4 + 3] >= threshold && Math.abs(r % w - x) <= 1) {
          seen[r] = 1
          queue[size++] = r
        }
      }
    }
    if (size < 45) continue
    const index = Math.floor((y0 + y1) * rows / (2 * h)) * columns + Math.floor((x0 + x1) * columns / (2 * w))
    regions[index].push({ pixels: queue.slice(0, size), x0, y0, x1, y1 })
  }
  for (const [i, key] of cells.entries()) {
    if (!key) continue
    const parts = regions[i].sort((a, b) => b.pixels.length - a.pixels.length)
    if (!parts.length) throw Error('Missing silhouette: ' + key)
    const keep = parts.filter(r => r.pixels.length >= parts[0].pixels.length * .004)
    const left = Math.min(...keep.map(r => r.x0)), top = Math.min(...keep.map(r => r.y0))
    const width = Math.max(...keep.map(r => r.x1)) - left + 1
    const height = Math.max(...keep.map(r => r.y1)) - top + 1
    const out = Buffer.alloc(width * height * 4)
    for (const part of keep) for (const q of part.pixels) {
      const j = (q % w - left + (Math.floor(q / w) - top) * width) * 4
      data.copy(out, j, 4 * q, 4 * q + 3)
      out[j + 3] = 255
    }
    const sprite = sharp(out, { raw: rgba(width, height) })
    const round = /^(dao|realm|title|tower|rarity|refining)\//.test(key) || ['@fine', '@nether', '@celestial'].includes(key)
    if (round) sprite.resize(320, 320, { fit: 'fill' })
    sprites.set(key, await sprite.png().toBuffer())
  }
}

// Composite at double resolution. Grow a circular silhouette in warm ink
// behind the original paint, then downsample once for antialiased edges.
async function paint(layers, width, height, border) {
  const { data } = await blank(width, height).composite(layers).raw().toBuffer({ resolveWithObject: true })
  const mask = Buffer.alloc(width * height)
  const disk = []
  for (let y = -border; y <= border; y++) for (let x = -border; x <= border; x++)
    if (x * x + y * y <= border * border) disk.push(y * width + x)
  for (let i = 0; i < mask.length; i++) {
    if (data[i * 4 + 3] < 128) continue
    if ([i - 1, i + 1, i - width, i + width].every(j => data[j * 4 + 3] >= 128)) continue
    for (const offset of disk) mask[i + offset] = 1
  }
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    const alpha = data[i * 4 + 3] / 255
    for (let c = 0; c < 3; c++) data[i * 4 + c] = data[i * 4 + c] * alpha + ink[c] * (1 - alpha)
    data[i * 4 + 3] = 255
  }
  return sharp(data, { raw: rgba(width, height) }).resize(width / 2, height / 2).png().toBuffer()
}

async function layer(key, w, h, dx = 0, dy = 0) {
  const input = await sharp(sprites.get(key)).resize(w, h, { fit: 'contain', background: transparent }).png().toBuffer()
  return { input, left: dx - Math.floor(w / 2), top: dy - Math.floor(h / 2) }
}
async function save(key, layers) {
  const [category, id] = key.split('/')
  const big = category === 'sword' || id === 'relic_wooden_sword' || id === 'taiji_pool'
  const w = big || id === 'sword_corridor' ? 1024 : 512
  const h = big || id === 'thunder_hall' ? 1024 : 512
  const border = category === 'refining' ? 2 : big ? 9 : 5
  const stack = layers || [await layer(key, Math.round(w * .79), Math.round(h * .79))]
  let png = await paint(stack.map(l => ({ ...l, left: l.left + w / 2, top: l.top + h / 2 })), w, h, border)
  if (category === 'refining') {
    const glow = await sharp(png).tint('#c383ff').blur(6).png().toBuffer()
    png = await sharp(glow).composite([{ input: png }]).png().toBuffer()
  }
  mkdirSync(root + '/' + category, { recursive: true })
  for (let quality = 92; quality >= 28; quality -= 4) {
    const bytes = await sharp(png).webp({ quality, effort: 5, smartSubsample: true }).toBuffer()
    if (bytes.length >= 45000) continue
    writeFileSync(filename(key), bytes)
    return
  }
  throw Error('Cannot fit ' + key)
}

for (const [name, path] of Object.entries(inputs)) await splitSheet(name, path)
for (const key of sprites.keys()) if (!key.startsWith('@')) await save(key)
if (inputs.herb && inputs.garden) {
  for (const id of Object.keys(palette.seed)) await save('seed/' + id, [
    await layer('@pouch', 404, 404), await layer('herb/' + id, 216, 192, 20, 65),
  ])
}

if (inputs.pill) {
  for (const id of Object.keys(palette.pill)) {
    const [, base, note, grade] = id.match(/^(.+?)(?:_(warm|clear))?(?:_(fine|celestial|nether))?$/)
    if (!grade && !note) continue
    const size = grade ? 304 : 396
    const parts = [await layer('pill/' + base, size, size)]
    if (grade) parts.push(await layer('@' + grade, 408, 408))
    if (note) parts.push(await layer('@' + note, 164, 164, 117, 117))
    await save('pill/' + id, parts)
  }
}
if (inputs.hero && inputs.res) {
  const colors = ['#9af2d2', '#74e4f3', '#ca92ff', '#ffc754', '#ff7442']
  for (const [i, color] of colors.entries()) {
    const blade = await layer('relic/relic_wooden_sword', 768, 768)
    const halo = await blank(1024).composite([{input: blade.input}]).png().toBuffer()
    const aura = await sharp(halo).tint(color).blur(10 + i * 2).png().toBuffer()
    const stack = [{ input: aura, left: -512, top: -512 }, blade]
    for (let n = 0; n <= i; n++)
      stack.push(await layer('resource/talentPoints', 88, 88, 8 + n * 78, 176 - n * 78))
    await save('sword/' + (i + 1), stack)
  }
}

// Measure a representative midtone from actual paint, excluding outline and glare.
async function swatch(path) {
  const data = await sharp(path).resize(64,64).ensureAlpha().raw().toBuffer()
  const rgb = [0, 0, 0]
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    const max = Math.max(data[i], data[i+1], data[i+2])
    if (data[i+3] < 210 || max < 85 || max > 245) continue
    const weight = 1 + (max - Math.min(data[i], data[i+1], data[i+2])) / 45
    for (let c = 0; c < 3; c++) rgb[c] += data[i+c] * weight
    total += weight
  }
  if (!total) throw Error('No midtones: ' + path)
  return '#' + rgb.map(x => Math.round(x / total).toString(16).padStart(2, '0')).join('')
}

const proofs = {
  garden: ['building', 'stage', 'tile'], armory: ['relic', 'sword'], manuals: ['technique'],
  herbs: ['herb', 'seed'], pills: ['pill'], treasures: ['curio'], stars: ['star-core', 'spirit-fire'],
  resources: ['resource'], emblems: ['dao', 'realm', 'tower', 'title'], controls: ['hud', 'rarity', 'refining'],
}
for (const [name, groups] of Object.entries(proofs)) {
  const files = groups.flatMap(g => Object.keys(palette[g]).map(id => g + '/' + id))
  const cols = 6, size = 104
  for (let offset = 0; offset < files.length; offset += 30) {
    const batch = files.slice(offset, offset + 30)
    const tiles = []
    for (const [i,key] of batch.entries()) {
      const file = filename(key)
      const [category, id] = key.split('/')
      palette[category][id] = await swatch(file)
      const background = (i + Math.floor(i / cols)) % 2 ? '#2d1d12' : '#f5ebd3'
      const input = await sharp(file).resize(size, size, { fit: 'contain', background }).flatten({background}).png().toBuffer()
      tiles.push({ input, left: (i % cols) * size, top: Math.floor(i / cols) * size })
    }
    const proof = blank(size * cols, size * Math.ceil(batch.length / cols)).composite(tiles)
    for (let quality = 87; quality > 0; quality -= 5) {
      const bytes = await proof.webp({quality}).toBuffer()
      if (bytes.length < 45000) {
        writeFileSync(source + '/' + name + (1 + offset / 30) + '.webp', bytes)
        break
      }
    }
  }
}
writeFileSync(source + '/palette.ts', 'export const palette = ' + JSON.stringify(palette, null, 2) + ' as const\n')

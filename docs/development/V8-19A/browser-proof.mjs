// Recheck immutable production captures. To collect new evidence use browser.mjs;
// this verifier never runs a browser, rebuilds the app or updates the reports.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { act, newSession } from '../../../src/engine/marketDao/pokerSession.ts'
import { fingerprint, pinned } from './browser-common.mjs'
import { routes, seed } from './browser-routes.mjs'

const here = import.meta.dirname
const read = async file => JSON.parse(await readFile(join(here, file + '.json'), 'utf8'))
const sha = contents => createHash('sha256').update(contents).digest('hex')
const all = (p,id) => p.steps.filter(step => step.id === id)
function one(p,id) {
  const events = all(p,id)
  assert.equal(events.length,1,p.lane + ': ' + id)
  return events[0]
}
function shot(p,id) {
  const frame = p.screens.find(s => s.name === p.label + '-' + id + '.jpg')
  assert(frame,p.lane + ': missing ' + id)
  return frame
}

function jpeg(bytes) {
  assert.equal(bytes.readUInt16BE(0),0xffd8)
  assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9)
  for (let i = 2; i + 9 < bytes.length;) {
    assert.equal(bytes[i],255)
    const kind = bytes[i+1], len = bytes.readUInt16BE(i+2)
    assert(len >= 2)
    if (kind === 0xc0 || kind === 0xc2) return [bytes.readUInt16BE(i+7),bytes.readUInt16BE(i+5)]
    i += 2 + len
  }
  throw Error('Missing JPEG frame')
}

async function verifyFiles(phase,lanes) {
  const report = await read('browser-' + phase)
  assert(report.completed)
  assert.equal(report.pinned,pinned)
  assert.equal(report.phase,phase)
  assert.deepEqual(report.errors,[])
  const archived = await read('../V8-18A/browser-baseline')
  assert.deepEqual(report.warnings.filter(w => !archived.warnings.includes(w)),[])
  assert.deepEqual(report.profiles.map(p => p.lane),report.lanes)
  assert.deepEqual([...report.lanes].sort(),lanes.sort())
  const names = [], dir = join(here,'screens',phase)
  let hits = 0, checked = 0, min = Infinity, gestures = 0
  for (const p of report.profiles) {
    assert(p.completed)
    const mobile = ['phone','reduced'].includes(p.lane)
    assert.deepEqual([p.label,p.input,p.width,p.height,p.dpr],
      mobile ? ['phone','touch',390,844,2] : ['desktop','mouse',1280,800,1])
    const entry = one(p,'ui-import')
    assert.deepEqual([entry.schema,entry.realm,entry.stones,entry.coldMarketRequests],[21,3,750,[]])
    assert.equal(entry.effective,{desktop:'rich',phone:'eco',still:'still',reduced:'still'}[p.lane])
    assert.equal(entry.seed,phase === 'migration' ? 1 : seed)
    assert.deepEqual(one(p,'market').tabs,['common','night','gathering','seeking'])
    assert(p.gestures > 20)
    gestures += p.gestures
    for (const s of p.screens) {
      assert.match(s.name,/^(desktop|phone)-[a-z0-9-]+\.jpg$/)
      assert(!names.includes(s.name))
      names.push(s.name)
      const jpegBytes = await readFile(join(dir,s.name))
      assert.equal(sha(jpegBytes),s.sha256,s.name)
      assert.deepEqual(jpeg(jpegBytes),[p.width,p.height])
      assert.deepEqual(s.size,[p.width,p.height])
      assert.equal(s.power,entry.effective,s.name)
      assert(!s.bad,JSON.stringify([s.name,s.bad]))
      assert.equal(s.hits,s.checked,s.name)
      assert(!s.min || s.min >= 44,s.name)
      if (s.min) min = Math.min(min,s.min)
      checked += s.checked
      hits += s.hits
      if (s.growth) assert(s.growth.every(g => !g.clipped))
    }
  }
  assert.deepEqual(names.sort(),(await readdir(dir)).sort())
  assert.deepEqual(report.summary,{gestures,captures:names.length,checked,hits,min,issues:[]})
  console.log(phase, report.summary)
  return report
}

function soundAndOrder(trace) {
  assert(trace.beats.length >= 3 && trace.tones.length > 0 && trace.ms > 0)
  const sequence = ['pattern','good','held','relic','rule','total']
  assert.equal(trace.tags[0].kind,'pattern')
  assert.equal(trace.tags.at(-1).kind,'total')
  assert.equal(trace.tags.length,trace.beats.length)
  for (const [i,b] of trace.beats.entries()) {
    const t = trace.tags[i]
    assert.equal(t.seq,i)
    assert.equal(b.seq,i)
    assert.equal(b.name.split('-')[0],t.kind)
    assert.equal(b.points,trace.score ?? 0)
    assert(b.t >= (trace.beats[i-1]?.t ?? 0) && b.t <= trace.ms)
    if (i) assert(sequence.indexOf(t.kind) >= sequence.indexOf(trace.tags[i-1].kind))
  }
}
function clean(p,kind) {
  const e = all(p,'isolation').find(s => s.kind === kind)
  assert.deepEqual(e.stones,[750,750])
  assert.equal(e.book,e.bookAfter)
  assert.equal(e.rights,e.rightsAfter)
  assert(!e.events.some(k => k.includes('market-book')))
  if (kind === 'uninterrupted') {
    assert.equal(e.main,e.mainAfter)
    assert(!e.events.some(k => k.includes('wendao_changsheng_save_v1')))
  }
  if (kind === 'live-hand' || (kind === 'uninterrupted' && all(p,'lesson').at(-1).returning)) assert(e.book)
  else assert.equal(e.book,null)
}
function lesson(p) {
  for (const kind of ['photographs','uninterrupted','live-hand']) clean(p,kind)
  const extra = all(p,'isolation').filter(s => s.kind === 'timer-crossing')
  for (const e of extra) {
    assert(e.ms >= 14000 && e.main !== e.mainAfter && e.rights === e.rightsAfter && e.book === e.bookAfter)
    assert(e.events.every(k => k === 'wendao_changsheng_save_v1' || k === 'wendao_changsheng_save_v1:previous'))
  }
  assert.deepEqual(all(p,'lesson').map(s => s.snapshots),[true,false,...extra.map(() => false)])
  for (const l of all(p,'lesson')) {
    assert.deepEqual(l.picked,['2','3','4','5','9'])
    assert.deepEqual([l.before,l.after,l.straight,l.flush],[1620,4860,475,23760])
  }
  for (const [s,n] of [['suits',1],['flush',2],['mirror',3],['gain',3],['edict',4],['finish',4]]) {
    const h = shot(p,'lesson-' + s).halo
    assert.equal(h.step,n)
    assert(h.count > 0 && h.gaps.every(x => x >= -1 && x <= 14))
  }
  const first = one(p,'lesson-gavel'), replay = one(p,'lesson-echo')
  soundAndOrder(first)
  soundAndOrder(replay)
  assert.deepEqual(first.tags.filter(t => t.kind === 'good').map(t => t.card),all(p,'lesson')[0].picked)
  assert(replay.tags.some(t => t.seat === '0' && t.target === '1'))
  // Measured first seven pitched notes, excluding opening/closing gongs.
  const notes = first.tones.map(t => t[1])
  const expected = [262,294,330,392,440,523,587]
  let j = 0
  for (const freq of notes) if (Math.abs(freq - expected[j]) <= 12) j++
  assert.equal(j,expected.length,JSON.stringify(notes))
  for (const id of ['lesson-drag','lesson-beam','lesson-color']) shot(p,id)
}

function opening(p,final) {
  const {faces} = one(p,'faces')
  assert.equal(faces.length,8)
  assert.equal(new Set(faces.map(f => f.suit)).size,4)
  for (const f of faces) {
    assert.equal(f.rank,Number(f.text))
    assert.equal(f.text,f.corner)
    assert.equal(f.pigment,{'赤丹':'#e85d4a','鎏剑':'#e8b85a','青阵':'#4fd1a5','幽符':'#a988ff'}[f.suit])
    assert(f.mark && f.hits === 5 && f.contrast > 4 && f.px > 40 && Math.min(...f.size) > 76)
  }
  const {times} = one(p,'taps')
  assert.deepEqual(times.map(t => t.id),faces.flatMap(f => [f.id,f.id]))
  assert(times.every(t => t.pointer === p.input && t.ms >= 0 && t.ms < 200))
  const sort = one(p,'sort'), deck = one(p,'deck')
  assert.deepEqual(sort.before.map(c => c.id),faces.map(c => c.id))
  assert.deepEqual(sort.onRack,'1 27 17')
  assert.notDeepEqual(sort.before,sort.sorted)
  assert.deepEqual([deck.count,deck.unique,deck.filtered],[52,52,13])
  assert.equal(one(p,'inspect').after,'')
  if (final) {
    assert.deepEqual(sort.tally,['true','true','false'])
    const shelf = all(p,'shelf')
    assert.deepEqual(shelf.map(s => s.stage),['pair','suit','rank','cleared','filled','removed-one'])
    for (const s of shelf) {
      assert.equal(s.count,5)
      assert.deepEqual(s.slots,s.selected.map((_,i) => i))
    }
    assert.deepEqual(shelf[0].selected,shelf[2].selected)
    assert.equal(shelf.at(-2).selected.length,5)
    assert.deepEqual(shelf.at(-1).selected,shelf.at(-2).selected.slice(1))
    for (const id of ['opening-fallthrough','missed-tap','stale-shelf']) assert.deepEqual(all(p,id),[])
    const e = shot(p,'watch-5').estimate
    assert.deepEqual([e.base,e.eye,e.price.replace(/\s/g,'')],['牌面货底','牌面眼力','估总价273000'])
    assert(e.gap > 0 && e.margin > 0)
    shot(p,'shelf-four')
    const long = shot(p,'long-badges').growth
    assert.equal(long.filter(t => t.text === '照·首牌再响二次').length,2)
    assert(long.slice(1).every(t => t.leftGap >= 0),JSON.stringify(long))
  } else {
    assert(all(p,'stale-shelf').some(s => s.intended === 3 && s.tally?.length === 4))
    if (p.lane === 'phone') assert(all(p,'opening-fallthrough').some(s => s.picked.includes('19')))
  }
}
function casts(p,n,final) {
  const [a,b] = all(p,'cast').filter(x => x.n === n)
  assert.deepEqual([a.spell,a.ids.length,a.slots,a.stock],['recolor',3,[2,1],[52,52]])
  assert.deepEqual([b.spell,b.ids.length,b.slots,b.stock],['destroy',2,[1,0],[52,50]])
  if (final) assert.deepEqual([a.gestures,b.gestures],[6,4])
}

function replayNight(p,n,final) {
  const starts = all(p,'start'), wins = all(p,'victory'), tales = all(p,'tale')
  const hammers = all(p,'strike').filter(a => a.n === n)
  const {plan,moves} = routes[n-1]
  const entry = (seed + Math.imul(n-1,0x9e3779b9)) >>> 0
  const start = starts[n-1], win = wins[n-1], tale = tales[n-1]
  assert.deepEqual([start.n,start.plan,start.seed],[n,plan,entry])
  let s = newSession(entry,1,[],plan), hit = 0
  for (const [i,a] of moves.entries()) {
    const t = act(s,a)
    assert.notEqual(s,t)
    if (a.type === 'hammer') {
      const h = hammers[hit++]
      assert.deepEqual([h.ids,h.watch,h.score,h.price,h.total,h.phase,h.pattern,h.revision],
        [a.ids,s.watch,s.score,t.last.total,t.score,t.phase,t.last.pattern,start.revision+i+1])
      soundAndOrder(h)
      const tags = t.last.beats.map(({kind,index,echo},seq) => ({
        seq,kind,...(kind === 'good' && {card:a.ids[index]}),
        ...(kind === 'held' && {card:s.hand[index].id}),
        ...(kind === 'relic' && {seat:String(index)}),
        ...(echo !== undefined && {target:String(echo)}),
      }))
      assert.deepEqual(h.tags,tags)
    }
    s = t
  }
  assert.equal(hit,hammers.length)
  assert.deepEqual([...new Set(hammers.map(h => h.watch))],[1,2,3,4,5])
  assert.equal(s.phase,'won')
  const stones = 766+24*n
  assert.deepEqual([win.n,win.watch,win.best,win.plan,win.paid[9],win.stones,win.curios],
    [n,5,s.best,plan,{wins:n,box:true},stones,['merchant_weights']])
  const phone = p.input === 'touch'
  assert.deepEqual([tale.n,tale.stones,tale.skip,tale.reply],
    [n,stones,phone,(phone ? ['turn','wait','ferry'] : ['sign','say','coin'])[n-1]])
  assert(tale.lines >= (phone ? 2 : 3))
  casts(p,n,final)
}
function walkthrough(p,final) {
  for (const r of all(p,'reload')) assert.equal(r.before,r.after)
  for (const d of all(p,'drag')) assert.deepEqual(d.before,d.after)
  const order = all(p,'order')[0]
  assert.deepEqual([order.before,order.after,order.seats],[1141,1647,['mirror','moon']])
  if (['still','reduced'].includes(p.lane)) {
    clean(p,'skip')
    casts(p,1,final)
    const h = one(p,'strike')
    soundAndOrder(h)
    assert.equal(h.price,1647)
    assert.deepEqual(h.animations,[])
    assert.equal(one(p,'reload').kind,'quiet')
    shot(p,'quiet-' + p.lane)
    return
  }
  lesson(p)
  if (final) assert.equal(all(p,'lesson').at(-1).returning,true)
  opening(p,final)
  for (let n = 1; n <= 3; n++) replayNight(p,n,final)
  const strikes = all(p,'strike')
  assert.equal(strikes.length,20)
  assert.equal(strikes[0].fast,false)
  assert(strikes.slice(1).every(s => s.fast))
  assert(strikes.some(s => s.tags.some((b,i) => b.kind === 'good' && b.card === s.tags[i-1].card && b.card === s.tags[i-2]?.card)))
  assert(strikes.some(h => h.n === 3 && h.tags.some(b => b.kind === 'held' && b.card === '2')))
  const growth = one(p,'growth')
  assert.deepEqual(growth.before[0],['moon','+0底 +0眼'])
  assert.deepEqual(growth.after[1],['moon','+20底 +2眼'])
  assert(shot(p,'growth').growth.some(g => g.text === '+20底 +2眼' && g.px >= 12))
  assert.equal(all(p,'chest').length,12)
  assert.deepEqual([...new Set(all(p,'chest').map(c => c.outcome))].sort(),['curse','skip','tool','treasure'])
  assert.deepEqual(all(p,'reload').map(s => s.kind),['after-inspection','underway','won'])
  assert.equal(new Set(one(p,'register').labels).size,56)
  assert.equal(one(p,'return').wins,3)
  assert.deepEqual(one(p,'old-tabs').tabs,one(p,'market').tabs)
  for (const id of ['entrance','hall','hand-rank','hand-suit','pair','loupe','catalogue','cast-recolor',
    'cast-destroy','reorder','watch-1','watch-2','watch-5','resonance','burst','rules','repeated','held',
    'craft-iron','craft-seal','chest','stall-1','stall-2','stall-3','stall-4','victory','tale-1','tale-2',
    'tale-3','oath','book','relics','night']) shot(p,id)
}

function crossing(p) {
  const previous = one(p,'old-book'), migration = one(p,'cross-version')
  assert.deepEqual(all(p,'old-night').map(n => [n.phase,n.watch]),[['won',5],['won',5],['won',5],['play',2]])
  assert.deepEqual(previous.before.choices,{1:'sign',2:'say',3:'coin'})
  assert.equal(previous.before.wins,3)
  assert.deepEqual(previous.before.paid[9],{wins:3,box:true})
  assert.equal(previous.oldBytes,migration.afterRead)
  assert.equal(previous.oldMoves,migration.priorMoves)
  assert.equal(previous.oldSeats.length,migration.newSeats.length)
  assert.equal(new Set(migration.newSeats).size,previous.oldSeats.length)
  assert.notEqual(previous.oldBytes,migration.newBytes)
  assert.equal(migration.newBytes,migration.afterReload)
  assert.equal(migration.revision,migration.beforeRevision+1)
  assert.deepEqual(previous.before,migration.after)
  assert.deepEqual(previous.purses,{schemaVersion:21,spiritStones:838,ownedCurios:['merchant_weights']})
  assert.deepEqual(previous.purses,migration.purses)
  assert.deepEqual([migration.watch,migration.cards,migration.edition],[2,8,'spirit'])
  assert.match(migration.notice,/旧夜续局/)
  shot(p,'legacy-v18a')
  shot(p,'legacy-resumed')
}

const original = await verifyFiles('round1',['desktop','phone'])
for (const p of original.profiles) walkthrough(p,false)
// First failed quick tap, same unpolished build; separate from campaign totals.
const diagnostic = await readFile(join(here,'screens/diagnostic/phone-spell.jpg'))
assert.deepEqual(jpeg(diagnostic),[390,844])
assert.equal(sha(diagnostic),'f1b120b0adeb785cc98dc762810e6d6d331dbbf850231da20e1f9ddb0c93ccbc')
if (process.argv[2] === '--round1') process.exit(0)
const candidate = await verifyFiles('final',['desktop','phone','still','reduced'])
for (const p of candidate.profiles) walkthrough(p,true)
const migration = await verifyFiles('migration',['desktop'])
crossing(migration.profiles[0])
assert.deepEqual(migration.build,candidate.build)
assert.notEqual(original.build.manifest,candidate.build.manifest)
for (const before of original.profiles) {
  const after = candidate.profiles.find(p => p.lane === before.lane)
  for (const id of ['hall','pair','lesson-suits','cast-recolor','cast-destroy','watch-5']) {
    assert.notEqual(shot(before,id).sha256,shot(after,id).sha256,id)
  }
  const actions = p => all(p,'strike').map(s => [s.n,s.watch,s.pattern,s.price,s.ids,s.total,s.tags])
  assert.deepEqual(actions(before),actions(after))
}
const closure = await read('build-audit')
assert.equal(closure.passed,true)
assert.equal(closure.pinnedBase,pinned)
// The detached baseline was built with Vite's optional analysis manifest.
// Preserve *all* 240 checksums, first verify that exact browser input,
// then rebuild the production-only manifest without that one sidecar.
const oldList = await readFile(join(here,'baseline.sha256'),'utf8')
const rows = oldList.trimEnd().split('\n')
const files = rows.map(l => l.slice(66))
assert.equal(sha(oldList),migration.baseline.manifest)
assert.equal(rows.length,migration.baseline.files)
assert.deepEqual(files,[...new Set(files)].sort())
assert(rows.every(row => /^[a-f0-9]{64}  [^/][^\r\n]*$/.test(row)))
for (const [path,digest] of Object.entries({...migration.baseline.market,'index.html':migration.baseline.html})) {
  assert.equal(rows[files.indexOf(path)],digest + '  ' + path)
}
const sidecar = 'c253a35527070ee375c49e987e290fb442e5347118927e29d54db2cde0140aa0  .vite/manifest.json'
assert.equal(rows[0],sidecar)
const productionRows = rows.slice(1)
assert.deepEqual([sha(productionRows.join('\n')+'\n'),migration.baseline.html,productionRows.length],
  [closure.base.distManifestSha256,closure.base.htmlSha256,closure.base.distFiles])
assert.deepEqual([candidate.build.manifest,candidate.build.html,candidate.build.files],
  [closure.candidate.distManifestSha256,closure.candidate.htmlSha256,closure.candidate.distFiles])
const art = Object.keys(migration.baseline.market).filter(f => f.includes('antique') && f.endsWith('.webp'))
assert.equal(art.length,6)
for (const f of art) for (const r of [original,candidate,migration]) {
  assert.equal(r.build.market[f],migration.baseline.market[f])
}
if (process.argv[2]) assert.deepEqual(await fingerprint(resolve(process.argv[2])),candidate.build)
console.log('Verified old/new crossover, identical action outcomes, four input profiles, six retained paintings and final build',candidate.build.manifest)

import { describe, expect, it } from 'vitest'
import { MONSTERS, TOWERS } from '../../data/caveDao/defenseData'
import { ENDLESS, VALLEYS } from '../../data/caveDao/valleys'
import { blank, recover, stamp } from './archive'
import { firstMap, heroOpen, remainingStars, talentKeys, validProgress } from './campaignRecord'
import { authenticatedDefense, createDefense, issue, stepDefense, type Defense, type TowerKind } from './defense'
import { advanceSpells, hit, terrainTick } from './defenseDamage'
import { runEnemies } from './defenseEnemies'
import { aura, freeze, seconds, towerRange } from './defenseField'
import { runAllies } from './defenseMelee'
import { runTowers } from './defenseTowers'
import { battleWaves, spawn } from './defenseWaves'
import { buildCaveDaoSyncPayload } from './worldBridge'

// Only combat micro-fixtures receive extra resources. Settlement tests use live commands.
function build(g: Defense, pad: number, kind: TowerKind, branch?: 0 | 1) {
  g.qi += 1000
  expect(issue(g, { type: 'build', kind, pad })).toBe(true)
  if (branch !== undefined) {
    for (let i = 0; i < 2; i++) expect(issue(g, { type: 'upgrade', pad })).toBe(true)
    expect(issue(g, { type: 'upgrade', pad, branch })).toBe(true)
  }
  return g.towers.at(-1)!
}

describe('阵枢和五塔', () => {
  it.each([
    ['camp','sword','blade'], ['camp','rune','frost'], ['camp','cannon','blaze'], ['rune','sword','tide'],
    ['array','camp','wall'], ['array','sword','split'], ['array','cannon','overload'], ['array','rune','bind'],
  ] as const)('%s 和 %s 双向成阵，拆掉立即失效', (a,b,kind) => {
    for (const [left,right] of [[a,b],[b,a]]) {
      const g = createDefense({ stage: 1 })
      build(g,0,left)
      build(g,1,right)
      expect(g.links).toEqual([{ a:0, b:1, kind }])
      issue(g, { type:'sell', pad:1 })
      expect(g.links).toHaveLength(0)
    }
  })

  it('阵枢光环只取最强的两座，聚宝灵泉加暴击和掉落', () => {
    const g = createDefense({ stage: 1 })
    const t = build(g, 1, 'sword')
    const spring = build(g, 0, 'array')
    for (const speed of [12, 18, 24]) {
      expect(aura(g,t).speed).toBe(speed)
      issue(g, { type: 'upgrade', pad: 0, branch: speed === 24 ? 1 : undefined })
    }
    build(g, 4, 'array')
    build(g, 8, 'array')
    expect(aura(g,t)).toEqual({ speed: 36, critical: true })
    const e = spawn(g, 'guard', 0)
    e.x = spring.x
    e.y = spring.y
    const start = g.qi
    hit(g, e, 999)
    hit(g, e, 999)
    expect(g.qi - start).toBe(Math.round(1.3 * MONSTERS.guard.bounty))
  })

  it('阵枢6秒沿线放电，剑营回血，玄符第4发定身', () => {
    const g = createDefense({ stage: 1 })
    const t = build(g,0,'array',0)
    const camp = build(g,1,'camp')
    const rune = build(g,3,'rune')
    const e = spawn(g,'chief',0)
    e.x = (t.x * 2 + camp.x) / 3
    e.y = (t.y * 2 + camp.y) / 3
    g.tick = seconds(1)
    const guard = g.allies[1]
    guard.hp = 50
    runAllies(g)
    expect(guard.hp).toBe(54)
    expect(t.skill).toBe(seconds(6))
    t.skill = 1
    rune.shots = 3
    runTowers(g)
    expect(e.arcSlow).toBe(seconds(2))
    expect(e.root).toBe(seconds(1.2))
    expect(e.hp).toBeLessThan(e.maxHp - 200)
  })

  it('阵枢连雷炮加速扩圈，飞剑按种子分裂副剑', () => {
    for (const kind of ['cannon','sword'] as const) {
      const g = createDefense({ stage: 1 })
      const t = build(g,0,kind)
      const array = build(g,1,'array')
      array.attack = 100
      const a = spawn(g,'chief',0), b = spawn(g,'chief',0)
      a.x = t.x
      a.y = b.y = t.y
      b.x = t.x + 100
      g.rand = 1
      runTowers(g)
      expect(b.hp).toBeLessThan(b.maxHp)
      expect(t.attack).toBe(seconds(TOWERS[kind][0].interval * (kind === 'cannon' ? .88 : 1) / 1.12))
    }
  })
})

describe('战前选择与重放', () => {
  it('3位阵主依次解锁，长老打飞怪并解冻超频，护法能同时拦3只', () => {
    const track = firstMap()
    expect(heroOpen(track,'sword_master')).toBe(true)
    expect(heroOpen(track,'array_elder')).toBe(false)
    track.stars.fill(1, 0, 5)
    expect(heroOpen(track,'array_elder')).toBe(true)
    expect(heroOpen(track,'iron_warden')).toBe(false)
    track.stars.fill(1, 5, 10)
    expect(heroOpen(track,'iron_warden')).toBe(true)
    const g = createDefense({ stage:11, hero:'array_elder' })
    const t = build(g,0,'rune')
    t.sealed = 100
    g.heroCd = 1
    const bird = spawn(g,'thunder_hawk',0)
    bird.x = g.hero.x - 160
    bird.y = g.hero.y
    runAllies(g)
    expect(bird.hp).toBeLessThan(bird.maxHp)
    expect([t.sealed,t.boost,g.heroCd]).toEqual([0,120,240])
    const w = createDefense({ stage:15, hero:'iron_warden' })
    expect(w.hero.hp).toBe(864)
    issue(w,{type:'hero',at:w.map.paths[0][0]})
    for (let i = 0; i < 4; i++) spawn(w,'guard',0)
    w.heroCd = 1
    runAllies(w)
    runEnemies(w)
    expect(w.enemies.filter(e => e.blockedBy === w.hero.id)).toHaveLength(3)
    expect(w.enemies.every(e => e.stun > 0)).toBe(true)
  })

  it.each(VALLEYS)('$name 的铁律和禁阵限制在引擎生效', ({id,iron,qi}) => {
    const h = createDefense({ stage:id, mode:'heroic', talents:{array:5} })
    expect([h.hearts,h.talents.array,battleWaves(h).length]).toEqual([1,3,6])
    const g = createDefense({ stage:id, mode:'iron' })
    expect(g.hearts).toBe(1)
    expect(battleWaves(g)).toHaveLength(1)
    expect(g.qi).toBeGreaterThan(qi)
    for (const kind of Object.keys(TOWERS) as TowerKind[]) {
      expect(issue(g,{type:'build',kind,pad:g.towers.length})).toBe(iron.allowed.includes(kind))
    }
    expect(g.towers).toHaveLength(2)
  })

  it('三种模式都能复算，不能篡改模式，五张无尽分别循环', () => {
    for (const mode of ['normal','heroic','iron'] as const) {
      const g = createDefense({ stage:25, mode, hero:'iron_warden' })
      issue(g,{type:'early'})
      issue(g,{type:'thunder'})
      stepDefense(g,6000)
      expect(g.status).toBe('lost')
      expect(authenticatedDefense(g)).toBe(true)
      g.options.mode = mode === 'normal' ? 'heroic' : 'normal'
      expect(authenticatedDefense(g)).toBe(false)
    }
    for (const map of ENDLESS) {
      const g = createDefense({ stage:map.id, endless:true })
      expect(g.map).toBe(map)
      stepDefense(g,6000)
      expect(g.cleared).toBeLessThan(g.wave)
      expect(authenticatedDefense(g)).toBe(true)
    }
  })
})

describe('地形与章末妖尊', () => {
  it('灵雾增加射程，狼母召狼并加速', () => {
    const g = createDefense({stage:5})
    expect(towerRange(g,build(g,0,'camp'))).toBe(185 * 1.15)
    const wolf = spawn(g,'boss_wolf',0)
    wolf.skill = 1
    runEnemies(g)
    expect(g.enemies.filter(e => e.kind === 'wolf' && e.haste)).toHaveLength(2)
  })
  it('地火无视护甲烧伤双方，烬衣侯清兵并留火', () => {
    const g = createDefense({stage:10})
    const land = g.map.terrain
    if (land.kind !== 'caldera') throw Error()
    build(g,0,'camp')
    const guard = g.allies[1], e = spawn(g,'armored_rhino',0)
    Object.assign(guard,land.sites[0])
    Object.assign(e,land.sites[0])
    g.tick = seconds(18)
    terrainTick(g)
    advanceSpells(g)
    expect(guard.maxHp - guard.hp).toBe(24)
    expect(e.maxHp - e.hp).toBe(38)
    const lord = spawn(g,'boss_ember',0)
    Object.assign(lord,land.sites[0])
    lord.skill = 1
    runEnemies(g)
    expect(guard.hp).toBe(0)
    expect(g.fires.some(f => f.hazard === 'ember')).toBe(true)
  })
  it('冰面减法抗、加移速、冻塔；连炮免疫，骨尊冻2座5秒', () => {
    const g = createDefense({stage:15})
    const land = g.map.terrain
    if (land.kind !== 'frost') throw Error()
    const a = build(g,0,'sword'), b = build(g,1,'array')
    const e = spawn(g,'mist',0)
    Object.assign(e,land.sites[0])
    hit(g,e,100,true)
    expect(e.maxHp - e.hp).toBe(77)
    runEnemies(g)
    expect(e.distance).toBeCloseTo(72 * 1.25 / 20)
    g.tick = seconds(22)
    terrainTick(g)
    expect(Math.max(a.sealed,b.sealed)).toBe(80)
    const boss = spawn(g,'boss_frost',0)
    boss.skill = 1
    runEnemies(g)
    expect([a.sealed,b.sealed]).toEqual([100,100])
    a.sealed = a.frozen = 0
    issue(g,{type:'sell',pad:0})
    b.sealed = b.frozen = 0
    build(g,0,'cannon')
    freeze(g,e,b,4)
    expect(b.sealed).toBe(0)
  })
  it.each([16, 17, 18, 19, 20])('第%i关禁阵只有一波，裂隙全程开启，守关首波仍关闭', stage => {
    for (const mode of ['normal', 'iron'] as const) {
      const g = createDefense({ stage, mode })
      g.wave = 1
      const wolf = spawn(g, 'wolf', 0)
      const hawk = spawn(g, 'thunder_hawk', 0)
      for (let i = 0; i < 160; i++) runEnemies(g)
      expect(wolf.jumped).toBe(mode === 'iron')
      expect(hawk.jumped).toBe(false)
    }
  })
  it('偶数波裂隙换路，毒祖跨两个血线召6只，毒云回血', () => {
    const g = createDefense({stage:20})
    const land = g.map.terrain
    if (land.kind !== 'marsh') throw Error()
    g.wave = 2
    const e = spawn(g,'wolf',0)
    for (let i = 0; i < 160 && !e.jumped; i++) runEnemies(g)
    expect(e.path).toBe(1)
    expect(e.x).toBeCloseTo(land.exit.x)
    const boss = spawn(g,'boss_venom',0)
    hit(g,boss,boss.hp * .55,true,1)
    expect(g.enemies.filter(m => m.kind === 'mite')).toHaveLength(6)
    const hp = boss.hp
    advanceSpells(g)
    expect(boss.hp).toBeGreaterThan(hp)
  })
  it('妖尊封塔并分路召卫，雷眼扣80，35秒内不可重放', () => {
    const g = createDefense({stage:25})
    const t = build(g,0,'camp')
    const e = spawn(g,'lord',2)
    e.skill = 1
    runEnemies(g)
    expect(t.sealed).toBe(120)
    expect(g.enemies.slice(1).map(m => m.path)).toEqual([2,3])
    g.qi = 79
    expect(issue(g,{type:'thunder'})).toBe(false)
    g.qi = 200
    expect(issue(g,{type:'thunder'})).toBe(true)
    expect([g.qi,t.sealed,g.thunderCd]).toEqual([120,0,700])
    expect(e.hp).toBeLessThan(e.maxHp)
    expect(issue(g,{type:'thunder'})).toBe(false)
  })
})

describe('新增怪物', () => {
  it('22怪和5妖尊，钻地免伤、死亡分裂、偷气返还、死亡冰封', () => {
    expect(Object.keys(MONSTERS)).toHaveLength(27)
    const g = createDefense({stage:16})
    const t = build(g,0,'camp')
    const burrow = spawn(g,'burrower',0)
    hit(g,burrow,burrow.hp * .5,true,1)
    const hp = burrow.hp
    hit(g,burrow,999)
    expect([burrow.hp,burrow.hidden]).toEqual([hp,50])
    hit(g,spawn(g,'splitter',0),999)
    expect(g.enemies.filter(e => e.kind === 'mite' && e.minion)).toHaveLength(2)
    const thief = spawn(g,'thief',0)
    thief.x = t.x
    thief.y = t.y
    const qi = g.qi
    runEnemies(g)
    expect(g.qi).toBe(qi - 8)
    hit(g,thief,999)
    expect(g.qi).toBe(qi + 16)
    hit(g,spawn(g,'frost_wraith',0),999)
    expect(t.frozen).toBe(50)
  })
  it('祭司治疗、毒蟾减甲、妖旗免减速、镜面反伤、犀妖免传送', () => {
    const g = createDefense({stage:20})
    build(g,0,'camp')
    const e = spawn(g,'armored_rhino',0)
    e.hp -= 150
    e.slow = 30
    for (const kind of ['banner_demon','shaman','venom_toad','mirror_fiend'] as const) spawn(g,kind,0).skill = 1
    runEnemies(g)
    expect(e.shield).toBe(45)
    expect(e.hp).toBeGreaterThan(e.maxHp - 150)
    expect(e.distance).toBeCloseTo(38 * 1.25 / 20)
    expect(g.allies[1].corrosion).toBe(80)
    const mirror = g.enemies.at(-1)!
    hit(g,mirror,100,false,1,g.hero)
    expect(g.hero.hp).toBe(g.hero.maxHp - 30)
    const t = build(g,1,'rune',0)
    e.x = t.x
    e.y = t.y
    e.distance = 400
    runTowers(g)
    expect(e.distance).toBe(400)
  })
})

describe('旧书与主档桥接', () => {
  it('V1/V2 校验后只在内存升级，保留旧书15星满配和无尽纪录', () => {
    const owner = '1:2:3:4:5'
    const packed = (p: object) => JSON.stringify({...p,check:stamp(JSON.stringify(p))})
    const page = blank(owner)
    expect(recover(packed(page),owner)).toEqual(page)
    const old = {...page,version:2,attempts:6,wins:5,act:3,marks:52,campaign:{
      stars:[3,3,3,3,3],talents:{seal:3,camp:3,cannon:3,rune:3,sword:3},endlessBest:12,
    }}
    const restored = recover(packed(old),owner)!.campaign!
    expect(restored.stars).toHaveLength(25)
    expect(remainingStars(restored)).toBe(0)
    expect(restored.endlessWaves).toEqual([12,0,0,0,0])
    expect(recover(packed({...old,campaign:{...old.campaign,stars:[1,1,1,1,1]}}),owner)).toBeNull()
    expect(recover(packed({...old,version:3}),owner)).toBeNull()
  })
  it('三十层加六个可选强化花60星，拒绝跳关勋章和无尽伪高分', () => {
    const track = firstMap()
    track.iron[0] = true
    expect(validProgress(track,1,1)).toBe(false)
    track.stars.fill(3)
    for (const k of talentKeys) track.talents[k] = 5
    expect(remainingStars(track)).toBe(21)
    track.mastery = [...talentKeys]
    expect(remainingStars(track)).toBe(15)
    expect(validProgress(track,26,3)).toBe(true)
    expect(validProgress({...track,endlessBest:10},26,3)).toBe(false)
    expect(validProgress({...track,mastery:['seal','seal']},26,3)).toBe(false)
  })
  it('章奖、两种勋章和无尽均按稳定ID生成，重复同步不增加ID', () => {
    const r = firstMap()
    expect(buildCaveDaoSyncPayload(r).milestoneRewards).toEqual([])
    r.stars.fill(3, 0, 4)
    r.bossKills[0] = true
    expect(buildCaveDaoSyncPayload(r)).toMatchObject({ chaptersCleared: 0, bossesCleared: 1, milestoneRewards: [] })
    r.stars.fill(3)
    r.heroic.fill(true,0,20)
    r.iron.fill(true,0,10)
    r.endlessWaves = [20,50,15,40,0]
    r.endlessBest = 50
    const payload = buildCaveDaoSyncPayload(r)
    expect(payload).toEqual(buildCaveDaoSyncPayload(r))
    expect(payload).toMatchObject({stars:75,chaptersCleared:5,heroicClears:20,ironClears:10,bestEndlessWave:50,bossesCleared:5})
    const rewards = payload.milestoneRewards!
    expect(rewards.map(m => m.id)).toEqual(['cave_ch1','cave_ch2','cave_ch3','cave_ch4','cave_ch5',
      'cave_heroic_5','cave_heroic_10','cave_heroic_20','cave_iron_5','cave_iron_10',
      'cave_endless_20','cave_endless_35','cave_endless_50'])
    expect(rewards.slice(0,5).map(m => m.relicEssence)).toEqual([40,70,110,160,240])
    expect(rewards.slice(1,4).map(m => m.blueprintId)).toEqual(['wind_bell_pavilion','sword_corridor','thunder_hall'])
  })
})

import { useLayoutEffect, useRef, useState } from 'react'
import { inkSynth } from '../../../audio/inkSynth'
import { COUNTERS, HEROES, MONSTERS, TALENTS, TOWERS } from '../../../data/caveDao/defenseData'
import { FORMATION_ACTS } from '../../../data/caveDao/story'
import { CHAPTERS, ENDLESS, VALLEYS } from '../../../data/caveDao/valleys'
import { RANKS, RANK_THRESHOLDS, homeAdvice } from '../../../engine/caveDao/archive'
import { readCampaignBook, selectHero, updateTalent, type CampaignBook } from '../../../engine/caveDao/campaignBook'
import { costs, ENDLESS_REWARD_LIMIT, heroOpen, talentKeys } from '../../../engine/caveDao/campaignRecord'
import type { HeroKind, Mode, TalentKind, Valley } from '../../../engine/caveDao/defenseTypes'
import { useWorldStore } from '../../../store/worldStore'
import { InkAvgTheatre } from '../../chronicle/InkAvgTheatre'
import { ActionForgeButton } from '../../gameUi'
import './Campaign.css'

const numeral = '〇一二三四五六七八九'
const branches = { camp: '剑营', sword: '剑台', cannon: '雷炮', rune: '玄符', array: '阵枢', seal: '法印' }
const scenes = ['summit/cave', 'exploration/ferry', 'summit/gear', 'exploration/tomb', 'summit/combat', 'summit/meridian']
const modes = { normal: '守关', heroic: '铁律', iron: '禁阵' }
const terrainTips = {
  bamboo: '灵雾阵眼 · 在标着“雾”的阵位建塔，射程增加15%。',
  caldera: '地火喷口 · 每18秒喷火，持续4秒，同时烧伤小怪和剑傀。',
  frost: '寒霜冰面 · 怪移速加25%，法抗减25点。每22秒冻塔4秒，连雷炮防冻。',
  marsh: '空间裂隙 · 偶数波的地面怪会从“入”跳到“出”，提前在出口补塔。',
  dragon: '星脉雷眼 · 花80灵气打全图360法伤并解封所有塔，冷却35秒。',
}
function terrainTip(map: Valley, mode: Mode) {
  if (map.terrain.kind === 'marsh' && mode === 'iron') {
    return '空间裂隙 · 整波开启，地面怪从“入”跳到“出”，提前在出口补塔。'
  }
  return terrainTips[map.terrain.kind]
}
const positions = {
  wide: [[10, 65], [26, 34], [42, 60], [58, 27], [75, 48], [90, 19]],
  tall: [[24, 84], [73, 69], [27, 54], [73, 39], [27, 24], [73, 10]],
}

/** Pin centres and the path behind them share a coordinate system. */
function Trail({ layout, cleared }: { layout: keyof typeof positions; cleared: number }) {
  const points = positions[layout]
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={'wd-map-' + layout} aria-hidden="true">
    {points.slice(1).map(([x, y], i) => {
      const [u, v] = points[i]
      const mid = (u + x) / 2
      const path = 'M' + u + ',' + v + ' C' + mid + ',' + (v - 17) + ' ' + mid + ',' + (y + 17) + ' ' + x + ',' + y
      return <g key={i} data-lit={i < cleared}>
        <path d={path} strokeWidth="4" stroke="#092022a1" vectorEffect="non-scaling-stroke" />
        <path d={path} strokeWidth="1.6" strokeDasharray="4 7" strokeLinecap="round"
          vectorEffect="non-scaling-stroke" stroke="currentColor" />
      </g>
    })}
  </svg>
}

function Landscape({ book, selected, select, region }: { book: CampaignBook; region: number; selected: number; select: (i: number) => void }) {
  const offset = region * 5
  const cleared = book.stars.slice(offset, offset + 5).filter(Boolean).length
  const places = [...VALLEYS.slice(offset, offset + 5).map(m => m.name), '无尽御潮']
  return <div className="wd-map-route" role="group" aria-label={CHAPTERS[region]}>
    <Trail layout="wide" cleared={cleared} />
    <Trail layout="tall" cleared={cleared} />
    {places.map((name, i) => {
      const locked = i === 5 ? cleared < 5 : offset + i >= book.unlocked
      const stars = book.stars[offset + i] ?? 0
      const score = i === 5 ? book.endlessWaves[region] ? '守过' + book.endlessWaves[region] + '波' : '未挑战'
        : stars ? '得' + stars + '星' : '未通关'
      const [x, y] = positions.wide[i], [u, v] = positions.tall[i]
      return <button key={name} className="wd-map-pin" type="button"
        style={{ '--x': x + '%', '--y': y + '%', '--u': u + '%', '--v': v + '%' } as React.CSSProperties}
        data-stage={i === 5 ? 'endless' : offset + i + 1} data-pin={i + 1} data-locked={locked}
        aria-label={name + ' · ' + (locked ? '尚未开启' : score)} aria-pressed={selected === i}
        onClick={() => { select(i); inkSynth.playChime(i) }}>
        <img alt="" draggable={false} src={'/art/' + scenes[i] + '.webp'} />
        <span className="wd-map-place"><i>{i === 5 ? '∞' : offset + i + 1}</i>{name}</span>
        <span className="wd-map-score" aria-hidden="true">{locked ? '未解锁' : (i === 5 ? score :
          [0, 1, 2].map(n => <svg viewBox="0 0 20 20" key={n} data-lit={n < stars}>
            <path d="M10 1Q11 9 19 10Q11 11 10 19Q9 11 1 10Q9 9 10 1Z" stroke="currentColor" strokeWidth="1.3" />
          </svg>))}</span>
      </button>
    })}
  </div>
}

export function CampaignStory({ id, close }: { id: number; close: () => void }) {
  const act = FORMATION_ACTS.find(a => a.id === id)
  if (!act) return null
  return <InkAvgTheatre key={id} volumeId={'cave-' + id} title={act.title}
    subtitle={'问阵三劫 · 第' + numeral[id] + '折'} beats={act.beats} mood={act.mood}
    setting={id === 1 ? undefined : 'mountain'} onClose={close} onSkip={close} closeLabel="归阵" />
}

function Scroll({ book, read }: { book: CampaignBook; read: (id: number) => void }) {
  return <div className="wd-map-scroll">
    <p>{RANKS[book.rank - 1]} · 阵印 {book.marks} 枚 · 守成 {book.wins} 次</p>
    {FORMATION_ACTS.map(act => {
      const open = book.acts.includes(act.id)
      return <button key={act.id} type="button" data-act={act.id} disabled={!open} onClick={() => read(act.id)}>
        <span>第{numeral[act.id]}折</span>{act.title}<small>{open ? '重温' : act.unlock}</small>
      </button>
    })}
    <p>{book.rank < RANKS.length
      ? '再拿' + (RANK_THRESHOLDS[book.rank] - book.marks) + '枚阵印升到「' + RANKS[book.rank] + '」。'
      : '阵印等级已满。'}</p>
    <p>每关首次守住得5枚阵印，首次三星再得3枚。<br />
      无尽按五张图的最高波数累计，最多拿{ENDLESS_REWARD_LIMIT}枚。<br/>灵气只补到上限，重复通关不会多发。</p>
    <p>图纸每种加10开局灵气，洞天核每个加5，各算前3个。<br/>
      当前有{book.blueprints}种图纸、{book.cores}个洞天核。</p>
    {book.best.length > 0 && <div>旧阵布局建议
      {homeAdvice(useWorldStore.getState(), book).map(t => <p key={t}>{t}</p>)}
    </div>}
  </div>
}

function StarTree({ book, busy, learn }: {
  book: CampaignBook; busy: boolean; learn: (key: TalentKind | 'reset') => void
}) {
  const [[k, n], inspect] = useState<[TalentKind, number]>(['camp', Math.min(4, book.talents.camp)])
  const skill = TALENTS[k][n]
  const used = talentKeys.some(key => book.talents[key] > 0)
  return <>
    <p aria-live="polite">可用星数 <strong>{book.freeStars}</strong> · 六脉点满花54星，每脉还可花1星强化普攻10%</p>
    <div className="wd-map-tree">
      {talentKeys.map(key => {
        const tier = book.talents[key]
        const price = costs[tier] ?? 1
        const full = book.mastery.includes(key)
        return <div key={key}>
          <h3>{branches[key]}</h3>
          {TALENTS[key].map(({ name, desc }, i) =>
            <button key={name} className="wd-map-bud" data-lit={i < tier} data-next={i === tier} type="button"
              onClick={() => inspect([key, i])} aria-pressed={key === k && n === i}
              aria-label={name + (i < tier ? '，已点亮。' : '。') + desc}><span>{name}</span></button>)}
          <button type="button" data-talent={key} className="wd-map-grow"
            aria-label={full ? branches[key] + '已满' : branches[key] + (TALENTS[key][tier]?.name ?? '普攻强化') + '花' + price + '星'}
            disabled={busy || book.freeStars < price || full || !!book.error}
            onClick={() => { inspect([key, Math.min(4, tier)]); learn(key) }}>{full ? '已满' : tier === 5 ? '强1★' : '花' + price + '★'}</button>
        </div>
      })}
    </div>
    <p className="wd-map-hint" aria-live="polite">{skill.name} · {costs[n]}星 · {skill.desc}</p>
    {!!book.legacyDiscount.length && <p>旧版已学的第3层仍按1星计费，重置后再学需要2星。</p>}
    <button data-action="reset-talents" className="wd-map-btn" type="button" disabled={busy || !used}
      onClick={() => { learn('reset'); inspect(['camp', 0]) }}>免费重置</button>
  </>
}

const titles = { talents: '60星阵谱天赋', acts: '战绩与故事', heroes: '选阵主英雄', guide: '战前情报' }
type Page = keyof typeof titles
type MenuProps = { onStart: (level: number, endless: boolean, mode: Mode) => void; onLesson: () => void; onClose: () => void }

function Guide({ map, mode }: { map: Valley; mode: Mode }) {
  const waves = mode === 'normal' ? map.waves : map[mode].waves
  const monsters = new Set(waves.flatMap(w => w.groups.map(group => group.kind)))
  return <div className="wd-guide">
    <h3>{map.name} · {map.paths.length}条进攻路线</h3>
    <p>{terrainTip(map, mode)}</p>
    {Array.from(monsters, key => {
      const m = MONSTERS[key]
      return <p key={key}><strong>{m.name}</strong>　物甲{Math.round(m.armor * 100)}% · 法抗{Math.round(m.resist * 100)}%<br/>{COUNTERS[key]}</p>
    })}
    <h3>防御塔与4级分支</h3>
    {Object.values(TOWERS).map(row => <div key={row[0].name}>
      {row.map((spec, i) => <p key={i}><strong>{spec.name} · {Math.min(i+1, 4)}级</strong>　{spec.cost}灵气<br/>{spec.desc}</p>)}
    </div>)}
    <h3>沿虚线建塔，激活8种组合</h3>
    <p>剑营连飞剑，剑傀伤害加25%。连玄符，剑傀获得30%血量的护盾。</p>
    <p>剑营连雷炮，爆炸半径加35%，引爆毒伤。飞剑连玄符，符攻击间隔缩短22%。</p>
    <p>阵枢连剑营，剑傀每秒回4%血。连飞剑，25%概率多打1只怪。</p>
    <p>阵枢连雷炮，半径加20%，冷却缩短12%。连玄符，每4发定身1.2秒。</p>
  </div>
}

export function Campaign({ onStart, onLesson, onClose }: MenuProps) {
  const [book, setBook] = useState(() => readCampaignBook(useWorldStore.getState()))
  const [region, setRegion] = useState(Math.floor((book.unlocked - 1) / 5))
  const [selected, select] = useState((book.unlocked - 1) % 5)
  const [mode, setMode] = useState<Mode>('normal')
  const [page, turn] = useState<Page>()
  const [story, read] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, report] = useState('')
  const leaf = useRef<HTMLElement>(null)
  const previous = useRef<HTMLButtonElement>(null)
  const offset = region * 5
  const endless = selected === 5
  const map = endless ? ENDLESS[region] : VALLEYS[offset + selected]
  const index = map.id - 1
  const passed = !!book.stars[index]
  const unlocked = endless ? passed : map.id <= book.unlocked
  const open = unlocked && (mode === 'normal' || passed)
  const starCount = book.stars.slice(offset, offset + 5).reduce((a,b) => a + b, 0)
  const count = (list: boolean[]) => list.slice(offset, offset + 5).filter(Boolean).length
  const rules = endless ? '20血，每轮敌人都会变强。只记录完整守住的波数。'
    : mode === 'normal' ? '20血 · 剩18血拿三星，剩10血拿两星。'
    : mode === 'heroic' ? '1血 · 6波精英快攻，天赋最多生效3层。'
    : '1血 · 1波长攻，只能建' + map.iron.allowed.map(k => branches[k]).join('和') + '。'
  useLayoutEffect(() => {
    if (page) leaf.current?.focus({ preventScroll: true })
    else previous.current?.focus({ preventScroll: true })
  }, [page])
  function openPage(p: Page, btn: HTMLButtonElement) {
    previous.current = btn
    turn(p)
  }
  async function save(result: ReturnType<typeof updateTalent>, chime: number) {
    leaf.current?.focus({ preventScroll: true })
    setBusy(true)
    const receipt = await result
    report(receipt.error)
    if (!receipt.error) {
      setBook(receipt.book)
      inkSynth.playChime(chime)
    }
    setBusy(false)
  }
  function pick(i: number) {
    select(i)
    setMode('normal')
  }
  return <section data-campaign="" className="wd-map" aria-label="护山大阵" data-region={region + 1}>
    <div className="wd-map-main" inert={!!page}>
      <header>
        <h2>护山大阵<small className="wd-income-note">不守也照常生息 · 按已过关卡续守</small></h2>
        <button data-action="heroes" className="wd-map-btn" onClick={e => openPage('heroes', e.currentTarget)}>
          阵主 · {HEROES[book.hero].name}</button>
        <button className="wd-map-btn" data-action="talents" onClick={e => openPage('talents', e.currentTarget)}>
          60星天赋</button>
        <button className="wd-map-btn" data-action="acts" onClick={e => openPage('acts', e.currentTarget)}>战绩</button>
        <button data-action="lesson" className="wd-map-btn" onClick={onLesson}>演练</button>
        <button data-action="close-campaign" className="wd-map-btn" onClick={onClose}>回洞府</button>
      </header>
      <nav className="wd-chapters" aria-label="地脉章节">
        {CHAPTERS.map((title, i) => <button key={title} data-chapter={i + 1} aria-pressed={i === region}
          onClick={() => { setRegion(i); pick(Math.max(0, Math.min(4, book.unlocked - 1 - i * 5))) }}>{title}</button>)}
      </nav>
      <div className="wd-totals">本章 {starCount}/15★　铁律 {count(book.heroic)}/5　禁阵 {count(book.iron)}/5</div>
      <Landscape book={book} selected={selected} select={pick} region={region} />
      <footer>
        <div className="wd-map-description" aria-live="polite">
          <h3>{map.name}<small>{endless ? '最高 ' + book.endlessWaves[region] + ' 波'
            : (mode === 'normal' ? map : map[mode]).waves.length + ' 波'}</small></h3>
          <p>{error || book.error || (!unlocked ? '先守住第' + (endless ? map.id : map.id - 1) + '关。'
            : !open ? '先完成本关守关，再来挑战。' : rules)}</p>
          <p>{terrainTip(map, mode)}</p>
        </div>
        <div className="wd-map-library">
          {!endless && (Object.keys(modes) as Mode[]).map(k =>
            <button className="wd-map-btn" data-mode={k} key={k} aria-pressed={mode === k}
              onClick={() => setMode(k)}>{modes[k]}{k !== 'normal' && book[k][index] && ' ✓'}</button>)}
          <button className="wd-map-btn" data-action="guide" onClick={e => openPage('guide', e.currentTarget)}>情报</button>
        </div>
        <ActionForgeButton data-action="start-stage" className="wd-map-start" disabled={!open || !!book.error || !!error || busy}
          onClick={() => onStart(map.id, endless, mode)}>{open ? '开始' + (endless ? '无尽' : modes[mode]) : '未解锁'}</ActionForgeButton>
      </footer>
    </div>
    {page && <div className="wd-map-veil" onClick={e => {
      if (!busy && e.target === e.currentTarget) turn(undefined)
    }}>
      <section data-leaf={page} ref={leaf} data-local-scroll="" tabIndex={-1} className="wd-map-leaf"
        aria-label={titles[page]} onKeyDown={e => {
          if (e.key === 'Escape' && !story) {
            e.preventDefault()
            e.stopPropagation()
            if (!busy) turn(undefined)
          }
        }}>
        <div className="wd-leaf-title"><h2>{titles[page]}</h2>
          <button data-action="close-leaf" disabled={busy} onClick={() => turn(undefined)}>关闭</button>
        </div>
        {page === 'talents' && <StarTree book={book} busy={busy} learn={k => save(updateTalent(book, k), 1)} />}
        {page === 'acts' && <Scroll book={book} read={read} />}
        {page === 'guide' && <Guide map={map} mode={mode}/>}
        {page === 'heroes' && (Object.keys(HEROES) as HeroKind[]).map(k =>
          <button key={k} data-role={k} aria-pressed={book.hero === k} className="wd-hero"
            disabled={busy || !!book.error || !heroOpen(book, k) || book.hero === k}
            onClick={() => save(selectHero(book, k), 2)}>
            <strong>{HEROES[k].name} · {book.hero === k ? '已出战' : heroOpen(book, k) ? '免费出战' : '打通第' + HEROES[k].chapter + '章解锁'}</strong>
            <span>{HEROES[k].desc}</span>
          </button>)}
        {(error || book.error) && <p role="alert">{error || book.error}</p>}
      </section>
    </div>}
    {story && <CampaignStory id={story} close={() => read(undefined)} />}
  </section>
}

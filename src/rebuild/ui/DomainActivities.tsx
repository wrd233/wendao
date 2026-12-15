import { useState } from 'react'
import { brew, grid, inspectCave, previewMove, type Fire } from '../../game/cave'
import { growthView } from '../../game/cultivation'
import { consignPills } from '../../game/economy'
import { activitiesRates } from '../app/activities'
import { localPills, manualLeft, towns } from '../app/activitiesCommerce'
import { fieldView } from '../app/clockField'
import { personalPaused, personalView } from '../app/personal'
import { Action, Acts, Heading, Line } from './controls'
import type { SceneProps } from './sceneTypes'

export { DomainTower } from './DomainActivitiesTower'
export { DomainSect } from './DomainActivitiesSect'

const seconds = (ms: number) => Math.ceil(ms / 1000) + ' 秒'
const rooms = ['炉田', '阵盘', '百艺', '市坊'] as const

function Spring({ game, canWrite, run, go }: SceneProps) {
  const a = game.activities
  const { firstPillSeconds, cropSeconds, furnaceSeconds, water, stonePerHour } = activitiesRates(a)
  const f = fieldView(game)
  const step = f.firstPillMs || f.nextMs
  return <>
    <p className="lj-lead" data-qa="water-report">空仓首丹 {firstPillSeconds} 秒 · 每草 {cropSeconds} 秒，开炉再候 {furnaceSeconds} 秒</p>
    <div className="lj-register">
      <Line label="六股分水" value={'稳修 ' + water.steady + ' · 灵田 ' + water.field + ' · 温炉 ' + water.warm} />
      <Line label="凝石" value={a.stoneOrder ? stonePerHour + ' 石 / 时' : a.board.warm ? '已让水给古木' : '待确认分水'} />
    </div>
    <Acts>
      <Action primary={!a.board.warm} name="water-warm" aria-pressed={a.board.warm}
        disabled={!canWrite || a.board.warm} onClick={() => void run({ kind: 'activities', action: 'water:warm' })}>古木温炉</Action>
      <Action name="water-stone" aria-pressed={a.stoneOrder} disabled={!canWrite || a.stoneOrder}
        onClick={() => void run({ kind: 'activities', action: 'water:stone' })}>改流凝石</Action>
    </Acts>
    <h2 data-qa="cave-stock">青灵草 {f.herbs} · 聚气丹 {f.pills}</h2>
    <p className="lj-quiet">{f.remainingMs !== null ? '炉中两草，余 ' + seconds(f.remainingMs) :
      a.manual ? '亲炉有约，余 ' + seconds(manualLeft(a)!) : f.growing ? f.automatic ? '草满两株便开炉。' :
        '只收草，不续炉。' : '一度许下，离山也按约收草。'}</p>
    <Acts>
      {game.start === 'lujin' ? <Action primary name="cave-lujin" onClick={() => go('field')}>往芦津炉田</Action> :
        !f.growing ? <Action primary name="field-start" disabled={!canWrite || !!a.manual}
          onClick={() => void run({ kind: 'field', mode: 'plant' })}>落种并许续炉</Action> :
          <Action name="cave-automatic" disabled={!canWrite || !!a.manual}
            onClick={() => void run({ kind: 'field', mode: f.automatic ? 'stop' : 'resume' })}>
            {f.automatic ? '停续炉 · 留草' : '恢复续炉'}</Action>}
      {f.growing && step !== null && step > 0 && <Action name="cave-next" disabled={!canWrite}
        onClick={() => void run({ kind: 'advance', ms: step })}>受控推进 {seconds(step)}</Action>}
    </Acts>
  </>
}

function Board({ game, canWrite, run }: SceneProps) {
  const { board } = game.activities
  const { at } = grid(board)
  const [id, select] = useState('field')
  const [cell, target] = useState<number | null>(null)
  const n = board.size
  const x = (cell ?? 0) % n, y = Math.floor((cell ?? 0) / n)
  const move = cell !== null ? previewMove(board, id, x, y) : null
  const next = move && inspectCave(move.board)
  const current = inspectCave(board)
  return <>
    <p className="lj-quiet">先选一处，再点落位。灵泉不动；田宜依坡，炉在地火旁接古木。</p>
    <Acts>{board.pieces.filter(p => p.id !== board.source.spring).map(p => <Action key={p.id}
      name={'board-' + p.id} aria-pressed={id === p.id} onClick={() => { select(p.id); target(null) }}>{p.label}</Action>)}</Acts>
    <div aria-label="五行阵盘" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(44px, 1fr))', gap: 3 }}>
      {Array.from({ length: n * n }, (_, i) => {
        const col = i % n, row = Math.floor(i / n)
        const piece = at(col, row)
        const hot = board.hearth.x === col && board.hearth.y === row
        const soil = board.slope.x === col && board.slope.y === row
        const title = piece?.label ?? (hot ? '地火' : soil ? '坡' : '·')
        return <Action key={i} name={'cell-' + i} disabled={piece?.id === board.source.spring}
          aria-label={`第 ${row + 1} 行第 ${col + 1} 列 · ${title}`} style={{ padding: 0 }}
          aria-pressed={cell === i} onClick={() => target(i)}>{title}</Action>
      })}
    </div>
    <Line label={move?.reason ?? '首丹'} value={current.firstPillSeconds + ' 秒' + (next ? ' → ' + next.firstPillSeconds + ' 秒' : '')} />
    {next && <p className="lj-quiet">温炉实收 {next.water.warm} 股，余水 {next.water.unused} 股。改位不清在制进度。</p>}
    {move && <Acts><Action name="move-yes" primary disabled={!canWrite || !move.ok || move.board === board}
      onClick={async () => { if (await run({ kind: 'activities', action: `move:${id}:${x}:${y}` })) target(null) }}>按此落位</Action>
      <Action name="move-no" onClick={() => target(null)}>作罢</Action></Acts>}
  </>
}

function Furnace({ game, canWrite, run }: SceneProps) {
  const a = game.activities
  const f = fieldView(game)
  const [fire, setFire] = useState<Fire>('武')
  const [press, setPress] = useState<number | undefined>(80)
  const plan = brew({ fire, press, pill: '聚气', known: a.deviation && a.overlap })
  const available = growthView(game.personal.self.growth).availableMind
  const left = manualLeft(a)
  const busy = f.automatic && f.growing || f.inProcess > 0
  return <>
    <h2>亲炼聚气丹 · 青灵草 {f.herbs}</h2>
    <Acts>{(['文', '武', '魔'] as const).map((label, i) => <Action key={label} name={'fire-' + label}
      aria-pressed={fire === label} onClick={() => setFire(label)}>{label}火 {4 + i * 2}</Action>)}</Acts>
    <p className="lj-quiet">开炉前约定压火。六至九成可降一温，七成半至八成半可降两温。</p>
    <Acts>{[undefined, 60, 75, 80, 85, 90].map(p => <Action key={p ?? 'off'} name={'press-' + (p ?? 'off')}
      aria-pressed={p === press} onClick={() => setPress(p)}>{p ? p + '%' : '不压'}</Action>)}</Acts>
    <Line label={'靶温 ' + plan.target + ' · 实温 ' + plan.heat} value={'预计 ' + plan.grade + (plan.output ? '品' : '')} />
    <Line label={'两草 · ' + plan.focus + ' 识'} value={'可用 ' + available + ' 识'} />
    <p className="lj-quiet">仙品须先经历温差与叠中靶心。已记：{a.deviation ? '偏温' : '未偏温'}、{a.overlap ? '叠中' : '未叠中'}。</p>
    <Acts>{left !== null ? <Action primary name="finish-brew" disabled={!canWrite}
      onClick={() => void run({ kind: 'advance', ms: left })}>受控推进 · 炉余 {seconds(left)}</Action> :
      busy ? f.automatic ? <Action name="brew-stop" disabled={!canWrite}
        onClick={() => void run({ kind: 'field', mode: 'stop' })}>仅停续炉 · 留草</Action> :
        <Action name="brew-wait" disabled={!canWrite} onClick={() => void run({ kind: 'advance', ms: f.remainingMs! })}>受控推进至原炉毕</Action> :
        <Action primary name="brew-yes" disabled={!canWrite || f.herbs < 2 || available < plan.focus}
          onClick={() => void run({ kind: 'activities', action: `brew:${fire}:${press ?? '无'}` })}>投两草 · 亲炼</Action>}</Acts>
    {a.brew && <Line label={'上炉 · ' + a.brew.plan.fire + '火'} value={a.brew.grade + ' · 出丹 ' + a.brew.output} />}
  </>
}

function Market({ game, canWrite, run }: SceneProps) {
  const g = game.personal.self.growth
  const a = game.activities
  const onRoute = a.shipment && a.shipment.status !== '到岸'
  const send = (action: string) => void run({ kind: 'activities', action })
  const { availableStones: cash, sealedStones } = personalView(game)
  return <>
    <h2>可支 {cash} 石 · 每笔托卖一丹</h2>
    {sealedStones > 0 && <p className="lj-quiet">芦津旧约另有 {sealedStones} 石，不作水脚。可先凝石或在南岸售丹。</p>}
    {towns.map(town => {
      const quote = consignPills(a.markets[town], 1)
      const stock = localPills(g, town)
      return <div key={town} className="lj-register">
        <Line label={town + ' · 余 ' + stock + ' 丹'} value={quote.sold ? `出价 ${quote.gross} · 佣 ${quote.commission}` : '收足'} />
        <Acts><Action name={'sell-' + town} disabled={!canWrite || !stock || !quote.sold}
          onClick={() => send('sell:' + town)}>售一枚 · 净 {quote.net} 石</Action>
          {town !== '南岸' && <Action name={'ship-' + town} disabled={!canWrite || !!onRoute || !localPills(g, '南岸') || cash < 6}
            onClick={() => send('ship:' + town)}>南岸发一丹 · 付 6 石</Action>}</Acts>
      </div>
    })}
    {a.shipment && <Line label={'水运 · ' + a.shipment.destination} value={a.shipment.status + '，到岸留驿'} />}
    {a.shipment && onRoute && <Acts><Action name="ship-arrive" disabled={!canWrite}
      onClick={() => void run({ kind: 'advance', ms: a.shipment!.voyage.arrive * 1000 - game.time })}>受控推进至靠岸</Action></Acts>}
    {a.shock ? <p className="lj-quiet">西山先约居民 {a.shock.reserved} 份，满足率由 {a.shock.without} 变为 {a.shock.withPolicy}。</p> :
      <Acts><Action name="market-shock" disabled={!canWrite} onClick={() => send('shock')}>推演西山保供 · 不动实账</Action></Acts>}
  </>
}

// The book's market and the cave's market share one component, one stock
// and the very same restriction on trading before opening the cave.
function unlocked(game: SceneProps['game']) {
  return game.personal.self.growth.r >= 2 && !personalPaused(game)
}

export function DomainMarket(props: SceneProps) {
  const open = unlocked(props.game)
  return <>
    <Heading mark="物篇 · 三地价目" title="市坊" />
    {!open && <Acts><Action primary name="market-cultivation" onClick={() => props.go('cultivation')}>先安定破境 · 筑基开府</Action></Acts>}
    <Market {...props} canWrite={props.canWrite && open} />
    <p className="lj-quiet">{props.game.activities.note}</p>
  </>
}

export function DomainCave(props: SceneProps) {
  const { game, canWrite, go } = props
  const [room, visit] = useState<typeof rooms[number]>('炉田')
  const open = unlocked(game)
  const Section = { 炉田: Spring, 阵盘: Board, 百艺: Furnace, 市坊: Market }[room]
  return <>
    <Heading mark="六股灵泉 · 水只走一处" title="洞府" />
    <Acts>{rooms.map(key => <Action name={'cave-' + key} key={key} aria-pressed={room === key}
      onClick={() => visit(key)}>{key}</Action>)}</Acts>
    {!open && <Acts><Action primary name="cave-cultivation" onClick={() => go('cultivation')}>先安定破境 · 筑基开府</Action></Acts>}
    <Section {...props} canWrite={canWrite && open} />
    <p className="lj-quiet">{game.activities.note}</p>
  </>
}

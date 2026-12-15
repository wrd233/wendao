import { BATTLE_MOVES, canWaitFrontier, estimateFloor, towerFloor, type inspectStock } from '../../../game/tower'
import { compareGear, gearView, REPRESENTATIVES, type GearForm, type GearStyle } from '../../../game/treasures'
import { basePower, towerBuild, type TowerIntent, type TowerState } from './journey'

export type Sheet = 'trial' | 'axes' | 'box' | 'pills' | 'log' | 'inventory'
export type Stock = ReturnType<typeof inspectStock>
export type Choice = { form: GearForm; style: GearStyle }
export interface PanelProps {
  state: TowerState
  stock: Stock
  choice: Choice
  select: (value: Choice) => void
  blocked: boolean
  pills: string[]
  send: (action: TowerIntent) => void
  show: (sheet: Sheet, trigger: HTMLButtonElement) => void
}
export const regionMap = [
  ['青林', 'green', 5], ['火狱', 'fire', 35], ['寒潭', 'cold', 50],
] as const
const labels = ['御剑', '斩岳', '引雷', '千蛊', '周天']
const steps = [
  ['一线穿三，折返再过。', '早回抢先，晚归可候冰开。'],
  ['贴近横扫，劈破定力再追。', '守位会改用力道较轻的远刃。'],
  ['先落主雷，再循近敌跳转。', '离得太远，雷便无从相接。'],
  ['近身起印，再引毒爆。', '不必先有丹毒；远处的雾更窄。'],
  ['择近敌绕环，最后收束。', '甲式每三次截下两成来势。'],
] as const

export function KitPanel({ state, choice, blocked, select, send, show }: PanelProps) {
  const current = gearView(state.gear)
  const { form, style } = choice
  const selected = REPRESENTATIVES.findIndex(p => p.form === form)
  const piece = REPRESENTATIVES[selected]
  const same = form === current.form && style === current.style
  const diff = compareGear(state.gear, form, style, basePower)
  const move = BATTLE_MOVES[form][style]
  return <>
    <div className="tw-heading">
      <div><small>{same ? '在身' : '试案，尚未换上'} · {piece.label}</small><h2>{piece.name}</h2></div>
      <button data-action="box" disabled={!current.trained} onClick={e => show('box', e.currentTarget)}>
        兵匣 {current.box} 级 ›
      </button>
    </div>
    <div className="tw-forms" aria-label="试换兵形">
      {REPRESENTATIVES.map((p, i) => <button key={p.id} data-action={'form-' + i}
        aria-label={p.label + ' · ' + p.name} aria-pressed={form === p.form}
        onClick={() => select({ ...choice, form: p.form })}>{labels[i]}</button>)}
    </div>
    <div className="tw-styles" aria-label="比较甲乙招式">
      {(['甲', '乙'] as const).map(k => <button key={k} data-action={k === '甲' ? 'style-a' : 'style-b'}
        aria-pressed={k === style} onClick={() => select({ form, style: k })}>
        <span>{k}</span> {BATTLE_MOVES[form][k].name}
      </button>)}
    </div>
    <div className="tw-differences">
      {same ? <><p>{steps[selected][0]}{steps[selected][1]}</p>
        <p className="tw-sub">{move.parts.map(([beat, kind]) => `${(beat / 10).toFixed(1)} 秒${kind}`).join('　')}
          <br />未实装的试案不会改动真品。{!current.trained && '真战后可温养兵匣。'}</p></>
        : <dl><dt>失去</dt><dd>{diff.lost}</dd><dt>得到</dt><dd>{diff.gained}</dd>
          <dt>条件</dt><dd>{diff.conditions}</dd></dl>}
    </div>
    <div className="tw-actions">
      <button data-action="axes" onClick={e => show('axes', e.currentTarget)}>十三项对照</button>
      <button data-action="trial" className={same ? 'tw-primary' : ''} onClick={e => show('trial', e.currentTarget)}>试影</button>
      <button data-action="equip" className={same ? '' : 'tw-primary'} disabled={same || blocked}
        onClick={() => send(['equip', form, style])}>{same ? '已在身' : '换上' + move.name}</button>
    </div>
  </>
}

export function FrontierPanel({ state, blocked, send, show, pills }: PanelProps) {
  const f = state.frontier
  const done = f.cleared >= 50
  const next = towerFloor(Math.min(50, f.cleared + 1))
  const build = towerBuild(state.gear)
  const estimate = estimateFloor(next.floor, build)
  const atDoor = f.status === 'gate' || f.status === 'defeat'
  const enemy = next.enemy === '群' ? next.squad.join('、') : next.enemy
  const canWait = canWaitFrontier(f) && f.creditSeconds < 1800
  const prize = f.last?.prizes.map(p => p.name + ' × ' + p.quantity).join('、')
  return <>
    <div className="tw-heading">
      <div><small>{next.region} · 第 {next.floor} 层 · {({
        gate: '初见停门', ready: '下一战', paused: '撤推中', defeat: '败退待决', complete: '已通过',
      })[f.status]}</small>
        <h2>{enemy}</h2></div>
      <button data-action="log" onClick={e => show('log', e.currentTarget)}>战簿 ›</button>
    </div>
    <div className="tw-progress" aria-label={`已过 ${f.cleared} 层`}>
      {([['青林', 0, 20], ['火狱', 20, 35], ['寒潭', 35, 50]] as const).map(([name, from, to]) =>
        <div key={name}><span>{name} {from + 1}–{to}</span>
          <i><b style={{ width: Math.max(0, Math.min(1, (f.cleared - from) / (to - from))) * 100 + '%' }} /></i></div>)}
    </div>
    <div className="tw-prose">
      <p>{done ? '寒潭灯尽，可留人镇守。' : next.sign}</p>
      <p className="tw-sub">{done ? '本卷止于五十层。已领的首赏不再重发。' :
        `估阻 ${estimate.ratio.toFixed(2)} · ${estimate.advice}。只估不判，入关见分晓。`}
        {prize && <> 上一战入袋：{prize}。</>}</p>
    </div>
    <dl className="tw-figures">
      <div><dt>已行路</dt><dd>{f.travelSeconds} 秒</dd></div>
      <div><dt>实战用时</dt><dd>{+(f.battleTicks / 120).toFixed(2)} 秒</dd></div>
      <div><dt>乘势尚余</dt><dd>{f.creditSeconds} 秒</dd></div>
    </dl>
    {!done && <div className="tw-inline">
      <button data-action="pills" onClick={e => show('pills', e.currentTarget)}>战备 {pills.length} / 2 ›</button>
      <small>{atDoor ? '等 1 秒抵后程 4 秒路，至多抵 1800 秒。' : '亲赴只打一层；托推不带丹，遇初见即停。'}</small>
    </div>}
    <div className="tw-actions">
      {done ? <button data-action="inventory" onClick={e => show('inventory', e.currentTarget)}>查收首赏</button> : <>
        {atDoor && <button data-action="pause" disabled={blocked} onClick={() => send(['pause'])}>撤推</button>}
        {atDoor && <button data-action="wait" disabled={blocked || !canWait}
          onClick={() => send(['wait'])}>{f.creditSeconds >= 1800 ? '乘势已满' : '等候 120 秒'}</button>}
        <button data-action="enter" className={atDoor ? 'tw-primary' : ''} disabled={blocked}
          onClick={() => send(['enter', ...pills])}>{pills.length ? '带丹' : ''}亲赴一战</button>
        {!atDoor && <button data-action="push" className="tw-primary" disabled={blocked}
          onClick={() => send(['push'])}>{f.status === 'paused' ? '重启托推' : '推至待决处'}</button>}
      </>}
    </div>
  </>
}

export function RoutePanel({ state, stock, blocked, send, show }: PanelProps) {
  const { suppression: { sites, seconds, split }, frontier } = state
  const allocated = Object.values(sites).some(s => s.allocation > 0)
  const active = Object.values(sites).some(s => s.allocation && !s.blocked)
  const divided = sites.青林.allocation === 6 && sites.寒潭.allocation === 6
  return <>
    <div className="tw-heading">
      <div><small>已守 {seconds} 有效秒 · 每 300 秒一轮</small>
        <h2>{divided ? '两地分守' : regionMap.find(([name]) => sites[name].allocation)?.[0] ?? '择地驻守'}</h2></div>
      <button data-action="inventory" onClick={e => show('inventory', e.currentTarget)}>查行囊 ›</button>
    </div>
    <div className="tw-sites">
      {regionMap.map(([domain, code, floor]) => {
        const site = sites[domain]
        const canProve = !!site.blocked && frontier.cleared >= floor
        return <div key={domain}>
          <div><strong>{domain} · {site.name}</strong> <span>已入 {stock.routes[site.name] ?? 0}</span>
            <small>{site.blocked || `本地 ${site.stock}/24 · 已守 ${site.rounds} 轮 · 采力 ${site.allocation}`}</small>
          </div>
          {canProve ? <button data-action={'prove-' + code} disabled={blocked}
            onClick={() => send(['prove', floor])}>无耗复战</button>
            : <button data-action={'route-' + code} aria-pressed={site.allocation > 0}
              disabled={blocked || !!site.blocked || site.allocation === 12}
              onClick={() => send(['assign', domain])}>{site.allocation ? site.allocation + ' 份 / 时' : '守此地'}</button>}
        </div>
      })}
    </div>
    <div className="tw-inline">
      <button data-action="route-split" disabled={blocked || !split || divided || !!sites.青林.blocked || !!sites.寒潭.blocked}
        onClick={() => send(['assign', '平分'])}>林潭各六份</button>
      {allocated && <button data-action="withdraw" disabled={blocked} onClick={() => send(['assign', '收队'])}>收队</button>}
      <small>{split ? '总采力仍为 12 份 / 时。' : '两域各实守一轮，方可分守。'}</small>
    </div>
    <div className="tw-actions">
      <button data-action="advance-300" className="tw-primary" disabled={blocked || !active}
        onClick={() => send(['advance', 300])}>守 300 秒</button>
      <button data-action="advance-600" disabled={blocked || !active} onClick={() => send(['advance', 600])}>守 600 秒</button>
    </div>
  </>
}

export function ExplorePanel({ state, blocked, send }: PanelProps) {
  const { stele, shore } = state.exploration
  const path = {
    unknown: ['note', '读旧笔记', '冰下有一线逆水。旧世留下的那笔，或许记了路。'],
    shelter: ['hook', '带上枝钩', '水痕绕开北壁，背风处有一枝莲。还差一根枝钩。'],
    hooked: ['dodge', '避开落冰', '枝钩在手。冰影先动，待它过去再探身。'],
    safe: ['pick', '取一支寒莲', '落冰已过。岸边这一支，便是本季的全部。'],
    stems: ['pick', '本季已采', '寒莲已入袋，岸边只余一截青茎。旧路不授镇守权。'],
  } as const
  const [act, label, clue] = path[shore.phase]
  const first = stele.mode === 'untouched'
  const straight = stele.mode === 'straight'
  const step = first ? 'copy' : straight ? 'groove' : 'water'
  return <>
    <section className="tw-case">
      <small>北崖 · 一碑三读</small>
      <h2>剑痕引水</h2>
      <p>{first ? '原碑两深一浅。先照着刻在试石上，看看水往哪里去。'
        : straight ? '直泄，苔枯。只耗普通苔一份。根须要留两股水，试着改刻回槽。'
          : stele.learned ? '两次水变，苔根仍留两股。活法记下了，原碑未动。' :
            '回槽已刻。再看两次水变，根须都能留住两股才算成。'}</p>
      <div className="tw-inline">
        <small>{first ? '照刻试石 · 耗普通苔一份' :
          `入 ${stele.inflow} · 留 ${stele.retained} · 走 ${stele.outflow} ｜水变 ${stele.observations}/2`}</small>
        <button className={stele.learned ? '' : 'tw-primary'} data-action={first ? 'stele-copy' : straight ? 'stele-recut' : 'water'}
          disabled={blocked || stele.learned} onClick={() => send(['explore', step])}>
          {first ? '照刻引水' : straight ? '改刻回槽' : stele.learned ? '已记活法' : '再候水变'}
        </button>
      </div>
    </section>
    <section className="tw-case">
      <small>独立旧案 · 旧世 {shore.previous} 层 / 今世 {shore.current} 层</small>
      <h2>浅岸取莲</h2>
      <p>{clue}</p>
      <div className="tw-inline">
        <small>止于 32 层，五十层首赏不重领。</small>
        <button className={stele.learned ? 'tw-primary' : ''} data-action={act === 'pick' ? 'lotus' : act}
          disabled={blocked || shore.phase === 'stems'} onClick={() => send(['explore', act])}>{label}</button>
      </div>
    </section>
  </>
}

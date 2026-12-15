import { lazy, useState } from 'react'
import { BATTLE_FORMS, BATTLE_MOVES, BATTLE_STYLES, canWaitFrontier } from '../../game/tower'
import { forgeCatalog } from '../app/g20-forge-catalog'
import { arenaStatus } from '../app/grand'
import { personalPaused, personalView } from '../app/personal'
import { Action, Acts, Heading, Line } from './controls'
import { BattleReceipt, battleBlock, type ArenaRoutes } from './BattleCurtain'
import type { SceneProps } from './sceneTypes'
import { Unfold } from './Unfold'

const G20Atlas = lazy(() => import('./G20Atlas').then(m => ({ default: m.G20Atlas })))

const rooms = ['兵匣', '登塔', '镇妖', '探幽', '千层图谱'] as const
const sites = [
  ['青林', 5], ['火狱', 35], ['寒潭', 50],
] as const
const status = { ready: '可登塔', gate: '初见停门', defeat: '败后待决', paused: '已驻足', complete: '寒潭已过' }

export function DomainTower({ game, run, canWrite, go, enter, onTrial }: SceneProps & ArenaRoutes) {
  const [room, visit] = useState<typeof rooms[number]>('兵匣')
  const t = game.activities.tower
  const { frontier: f, suppression, exploration: { stele, shore } } = t
  const { rack: gear, activeWeapon } = forgeCatalog(game)
  const { availableStones: cash, sealedStones } = personalView(game)
  const nextBox = gear.box + 1
  const blocked = personalPaused(game) || !canWrite
  const send = (action: string) => void run({ kind: 'activities', action: 'tower:' + action })
  const pause = canWaitFrontier(f)
  const { cleared, peak, last } = arenaStatus(game)
  const locked = battleBlock(game)
  const { form, style } = gear
  const special = form === '斩岳' && style === '乙'
  const pick = { unknown: ['note', '读旧札 · 辨水痕'], shelter: ['hook', '带枝钩'],
    hooked: ['dodge', '避落冰'], safe: ['pick', '摘寒莲'], stems: ['', '已留余茎'] }[shore.phase]
  return <>
    <Heading mark={`此身已过 ${cleared} 层 · ${cleared >= 1000 ? '登临塔顶' : cleared >= 50 ? '十四域' : status[f.status]}`} title="锁妖塔" />
    <div className="g20-tower-rooms" role="group" aria-label="塔中去处">
      {rooms.map(key => <Action key={key} name={'tower-' + key} aria-pressed={room === key}
        aria-label={key} onClick={() => visit(key)}>{key === '千层图谱' ? '图谱' : key}</Action>)}
      <Action name="nav-fight" aria-label="寒潭旧战与实战" onClick={() => go('fight')}>寒潭</Action>
    </div>
    {room !== '千层图谱' && <p data-qa="tower-gear" className="lj-lead">
      {form} · {style} · {activeWeapon?.name ?? gear.equipped[0].name} · {BATTLE_MOVES[form][style].name}
    </p>}
    {room === '千层图谱' && <Unfold back={() => visit('兵匣')} title="千层图谱">
      <G20Atlas game={game} run={run} canWrite={canWrite} go={go} onTrial={onTrial} />
    </Unfold>}
    <BattleReceipt game={game} />
    {room === '兵匣' && <>
      <Acts><Action primary name="tower-change" disabled={blocked}
        onClick={() => send(special ? 'equip:御剑:甲' : 'equip:斩岳:乙')}>
        {special ? '换回御剑 · 甲' : '试换斩岳 · 乙'}</Action>
        <Action name="tower-gate" onClick={() => visit('登塔')}>赴塔门</Action></Acts>
      <p className="lj-quiet">{activeWeapon ? '此形实战用本人所佩之器。' : '塔阁五器供此身入塔实用，不入私囊。'}换兵形或招式后须以新式重新验胜。</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 5 }}>
        {BATTLE_FORMS.flatMap(w => BATTLE_STYLES.map(s => {
          const active = w === form && s === style
          return <Action key={w + s} name={'gear-' + w + s} aria-pressed={active} disabled={blocked || active}
            onClick={() => send('equip:' + w + ':' + s)}>{w} {s} · {BATTLE_MOVES[w][s].name}</Action>
        }))}
      </div>
      <Action name="rack-gear" className="lj-fold" onClick={() => go('gear')}>查千器图鉴 · 洗练与铭雷 ›</Action>
      <Line label={'兵匣 ' + gear.box + ' 级'} value={`塔阁 ${gear.soul} 魄 · 可支 ${cash} 石`} />
      {sealedStones > 0 && <p className="lj-quiet">芦津旧约另有 {sealedStones} 石，不作共修款。可往洞府凝石或售丹。</p>}
      {!gear.trained && <p className="lj-quiet">亲用一器登塔后，方可共修。</p>}
      {nextBox <= 10 && <Acts><Action name="tower-box" disabled={blocked || !gear.trained || gear.soul < 8 * nextBox || cash < 12 * nextBox}
        onClick={() => send('box')}>共修一级 · 付 {8 * nextBox} 魄、{12 * nextBox} 石</Action></Acts>}
    </>}
    {room === '登塔' && <>
      <Line label={'历世至 ' + peak + ' 层'} value={cleared < 1000 ? '下一层 · ' + (cleared + 1) : '千层已过'} />
      {cleared < 1000 && <>
        <Acts><Action name="tower-enter" primary disabled={!canWrite || !!locked} onClick={() => enter('tower')}>
          亲赴第 {cleared + 1} 层 · 水墨实战
        </Action></Acts>
        <p className="lj-quiet">{locked || '此身出战，可随时接手。核验录像后记入长生录，首赏不重发。'}</p>
      </>}
      <Acts>
        <Action name="tower-atlas" onClick={() => visit('千层图谱')}>阅图谱 · 仿影试锋</Action>
        <Action name="tower-fight" onClick={() => go('fight')}>寒潭照水 · 看逐击</Action>
      </Acts>
      {f.cleared < 50 && <>
        <h2>旧阵托管 · 前五十层</h2>
        <Line label={`等候 ${f.waitSeconds} 秒`} value={`乘势 ${f.creditSeconds} / 1800 秒`} />
        <p className="lj-quiet">沿原阵实算，按原约记通关与首赏，不冒充亲战录像。连登不借战药，初见关主即停；每候一秒积四秒乘势，只抵熟路。</p>
        <Acts>
          <Action name="tower-push" disabled={blocked || f.status === 'gate' || f.status === 'defeat'}
            onClick={() => send('push')}>连登至停门</Action>
          <Action name="tower-managed" disabled={blocked} onClick={() => send('enter')}>托管单层 · 第 {f.cleared + 1} 层</Action>
          {pause && <Action name="tower-wait" disabled={blocked || f.creditSeconds >= 1800}
            onClick={() => void run({ kind: 'advance', ms: 120_000 })}>受控等候 120 秒</Action>}
          <Action name="tower-pause" disabled={blocked || !f.target} onClick={() => send('pause')}>收回登塔令</Action>
        </Acts>
      </>}
      {f.last && <Line label={`第 ${f.last.floor} 层 · ${f.last.ticks} 拍`}
        value={f.last.outcome === 'win' ? '实胜' : f.last.outcome === 'fast' ? '循旧胜' : '未过'} />}
    </>}
    {room === '镇妖' && <>
      <p className="lj-quiet">一队十二份工时。实胜后再发令，换器失证便停。每三百秒核一轮。</p>
      {sites.map(([name, floor]) => {
        const s = suppression.sites[name]
        return <div key={name} className="lj-register">
          <Line label={name + ' · ' + floor + ' 层'} value={s.name + '已交 ' + s.delivered} />
          <p className="lj-quiet">{s.blocked || `分得 ${s.allocation}/12 · 进度 ${s.progress} 秒`}</p>
          <Acts><Action name={'prove-' + name} disabled={blocked || f.cleared < floor}
            onClick={() => send('prove:' + floor)}>复战验胜</Action>
            <Action name={'assign-' + name} disabled={blocked || f.cleared < floor || s.allocation === 12}
              onClick={() => send('assign:' + name)}>全队驻守</Action></Acts>
        </div>
      })}
      <Acts><Action name="tower-split" disabled={blocked || f.cleared < 50} onClick={() => send('assign:平分')}>青林寒潭各半</Action>
        <Action name="tower-stop" disabled={blocked} onClick={() => send('assign:收队')}>收队</Action>
        <Action name="tower-progress" disabled={blocked}
          onClick={() => void run({ kind: 'advance', ms: 300_000 })}>受控推进 300 秒</Action></Acts>
    </>}
    {room === '探幽' && <>
      <h2>一碑三读 · 两深一浅</h2>
      <p className="lj-quiet">以苔试刻，量接水碗。换两回水仍留两份，才算读懂了旧碑。</p>
      <Line label={`入 ${stele.inflow} · 泄 ${stele.outflow} · 留 ${stele.retained}`}
        value={stele.learned ? '已证回槽' : `实测 ${stele.observations} / 2`} />
      <Acts><Action name="tower-copy" disabled={blocked || stele.mode !== 'untouched'} onClick={() => send('explore:copy')}>照刻 · 费一苔</Action>
        <Action name="tower-groove" disabled={blocked || stele.mode !== 'straight'} onClick={() => send('explore:groove')}>改刻回槽</Action>
        <Action name="tower-water" disabled={blocked || stele.mode !== 'groove'} onClick={() => send('explore:water')}>换水</Action>
        <Action name="tower-low" disabled={blocked || stele.mode !== 'groove'} onClick={() => send('explore:low-water')}>只放一份</Action></Acts>
      <h2>背风浅岸 · 寒莲</h2>
      <p className="lj-quiet">{shore.lotus ? '本季寒莲已入行囊。' : '浅岸不算登塔胜绩。旧札可指路，不能代人采莲。'}</p>
      <Acts><Action name={'shore-' + pick[0]} primary disabled={blocked || !pick[0]}
        onClick={() => send('explore:' + pick[0])}>{pick[1]}</Action></Acts>
    </>}
    {room !== '千层图谱' && game.activities.note !== last?.note && <p className="lj-quiet">{game.activities.note}</p>}
    <Action name="nav-world" className="lj-fold" onClick={() => go('world')}>查九州行程 ›</Action>
  </>
}

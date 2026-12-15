import { useState } from 'react'
import { TOWER_DOMAINS, towerFloor, towerForecast, type TowerFloor } from '../../game/content'
import { BATTLE_FORMS, BATTLE_MOVES, BATTLE_STYLES } from '../../game/tower'
import { gearView, type GearForm, type GearStyle } from '../../game/treasures'
import { towerGear } from '../app/activitiesTower'
import { arenaStatus } from '../app/g20-arena'
import { Action, Line } from './controls'
import type { SceneProps } from './sceneTypes'
import './G20Atlas.css'

type AtlasProps = SceneProps & { onTrial: (floor: number, form: GearForm, style: GearStyle) => void }

function nameOf(layer: TowerFloor) {
  if (layer.boss === '群') return layer.formation + ' · 群战'
  if (layer.boss === '巡王') return layer.foes + ' · 巡王'
  if (layer.boss === '峰影') return '峰影 · ' + layer.peakHint
  return layer.floor === 5 ? layer.boss : layer.boss + ' · 域王'
}

function Forecast({ layer }: { layer: TowerFloor }) {
  const [beat, at] = useState(0)
  const phase = towerForecast(layer.floor, beat * 12)
  const next = Array.from({ length: 6 }, (_, i) => towerForecast(layer.floor, (beat + i + 1) * 12).now)
  return <div className="g20-beats" data-qa="atlas-forecast">
    <div><b>第 {beat} 拍 · {phase.now}</b><span>{phase.next ? phase.inTicks / 12 + ' 拍后转' + phase.next : '六拍预告'}</span></div>
    <ol aria-label="接下来六拍">{next.map((tag, i) =>
      <li key={i} data-change={tag !== (i ? next[i - 1] : phase.now)}><small>+{i + 1}</small> {tag}</li>)}</ol>
    <div><Action name="atlas-origin" disabled={!beat} onClick={() => at(0)}>起势</Action>
      <Action name="atlas-tick" onClick={() => at((beat + 1) % 1200)}>下一拍</Action>
      <Action name="atlas-cycle" onClick={() => at((beat + 6) % 1200)}>往后六拍</Action></div>
  </div>
}

export function G20Atlas({ game, onTrial }: AtlasProps) {
  const { cleared, peak } = arenaStatus(game)
  const t = game.activities.tower, { exploration: { stele, shore } } = t
  const current = gearView(towerGear(t, game.personal.self.growth))
  const [form, choose] = useState<GearForm>(current.form)
  const [stance, style] = useState<GearStyle>(current.style)
  const [floor, visit] = useState(Math.min(1000, cleared + 1))
  const [draft, change] = useState(String(floor))
  const layer = towerFloor(floor)
  const zone = TOWER_DOMAINS[layer.domain - 1]
  const patrol = zone.id <= 3 ? t.suppression.sites[(['青林', '火狱', '寒潭'] as const)[zone.id - 1]] : null
  const leaders = Array.from({ length: Math.floor(zone.end / 5) - Math.floor((zone.start - 1) / 5) },
    (_, i) => towerFloor(5 * (Math.ceil(zone.start / 5) + i)))
  const pick = (value: number) => { change(String(value)); visit(value) }
  const valid = /^[1-9][0-9]{0,3}$/.test(draft) && Number(draft) <= 1000
  const destination = BATTLE_MOVES[form][stance]
  return <section className="g20-atlas" aria-label="千层十四域图谱" data-qa="tower-atlas">
    <p className="g20-atlas-head"><b>千层十四域</b><span>此身 {cleared} · 历世 {peak}</span></p>
    <div className="g20-zones">{TOWER_DOMAINS.map(d =>
      <Action key={d.id} name={'atlas-domain-' + d.id} aria-pressed={zone.id === d.id}
        aria-label={d.label + '，' + d.start + ' 至 ' + d.end + ' 层，域王 ' + d.boss}
        onClick={() => pick(d.end)}>{d.label}<small>{d.end}</small></Action>)}</div>
    <div className="g20-landmark" data-qa="atlas-site">
      <svg viewBox="0 0 240 102" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
        <circle cx="181" cy="37" r="25" fill="var(--gold)" opacity=".28" />
        <path d="M1 101 58 57 76 66 114 42 158 69 194 49 230 69 240 62V102Z" fill="var(--jade)" opacity=".13"/>
        <path d="M16 102 56 74 75 85 132 58 156 78 201 58 220 69 240 55V102Z" fill="var(--jade)" opacity=".17"/>
        <path d="M92 102 130 89 146 74 178 78 210 66 240 86V102Z" fill="var(--surface)" />
        <g fill="none" stroke="var(--gold)" strokeWidth="1.2" strokeLinejoin="round">
          <path d="M159 14v11l-11 7h22l-11-7m-7 8v6l-8 4h30l-8-4v-6m-15 11v5l-10 6h36l-10-6v-5m-18 12v6l-11 6h42l-11-6v-6M147 68v11m24-11v8m-14 3v-6h4v6"/>
        </g>
      </svg>
      <small>{zone.zone} · {zone.start}–{zone.end} 层</small>
      <h2>第 {floor} 层　{nameOf(layer)}</h2>
      <p>{zone.question}？</p><span>{zone.cue}</span>
    </div>
    <div className="g20-pick">
      <label>查层<input aria-label="输入塔层" inputMode="numeric" data-qa="atlas-floor" maxLength={4}
        value={draft} aria-invalid={!valid} onChange={e => change(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && valid) pick(Number(draft)) }} /></label>
      <Action name="atlas-open" disabled={!valid} onClick={() => pick(Number(draft))}>寻层</Action>
      <Action name="atlas-prev" aria-label="上一层" disabled={floor === 1} onClick={() => pick(floor - 1)}>−</Action>
      <Action name="atlas-next" aria-label="下一层" disabled={floor === 1000} onClick={() => pick(floor + 1)}>＋</Action>
    </div>
    {!valid && <p role="status">须取 1 至 1000 之间的整层。</p>}
    <div className="g20-trial">
      <select aria-label="试锋兵形" value={form} onChange={ev => choose(BATTLE_FORMS.find(f => f === ev.target.value)!)}>
        {BATTLE_FORMS.map(f => <option value={f} key={f}>{f}</option>)}</select>
      <select aria-label="试锋招式" value={stance} onChange={ev => style(BATTLE_STYLES.find(s => s === ev.target.value)!)}>
        {BATTLE_STYLES.map(s => <option key={s} value={s}>{s} · {BATTLE_MOVES[form][s].name}</option>)}</select>
      <Action name="atlas-trial" primary disabled={draft !== String(floor)}
        aria-label={`仿影试锋 · 第 ${floor} 层 · ${destination.name} · 不计真赏`}
        onClick={() => onTrial(floor, form, stance)}>仿影试锋<small>不计真赏</small></Action>
    </div>
    <Forecast key={floor} layer={layer} />
    <p className="lj-quiet">{layer.boss === '群' ? layer.foes + ' · ' + layer.arrival + '，群战只显地貌，不乘王相。' :
      floor === 5 ? '先盘身吐息，半血扫尾，不受域相。' : '域相照到来时的招式裁定，半血后留意换形。'}</p>
    <Line label={'势压 ' + layer.pressure} value={'气血 ' + (layer.hp4 / 10000) + ' · 定 ' + (layer.poise10 / 10)} />
    <Line label="首通" value={cleared >= floor ? '此身已过' : peak >= floor ? '历世曾至 · 今世未过' : '尚未通行'} />
    <Line label="镇妖" value={patrol ? (patrol.blocked || ('驻守 ' + patrol.allocation + '/12')) + ' · 已交 ' + patrol.delivered : '此域仅阅图试锋'} />
    <Line label="探幽" value={zone.id === 1 ? stele.learned ? '回槽已证' : '试石 ' + stele.observations + ' / 2'
      : zone.id === 3 ? shore.lotus ? '寒莲已取' : '浅岸留痕' : '再访须凭实事'} />
    <details>
      <summary>此域独战 · {leaders.length} 处</summary>
      <div className="g20-leaders">{leaders.map(site => <Action key={site.floor}
        name={'atlas-foe-' + site.floor} aria-pressed={site.floor === floor}
        onClick={() => pick(site.floor)}>{site.floor} · {nameOf(site)}</Action>)}</div>
    </details>
    <details>
      <summary>样品与旧事 · {zone.sample}</summary>
      <p>{zone.sample}可{zone.use}。翻阅与试锋不会改变当地所见。</p>
      {zone.branches.map(branch => <p key={branch.first} className="lj-quiet">
        初见 · {branch.first}。若{branch.changed}，再来可{branch.revisit.join('，或')}。</p>)}
    </details>
  </section>
}

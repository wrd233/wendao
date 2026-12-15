import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BATTLE_MOVES, CROWDS, crowdBattle, simulateBattle, type CrowdShape } from '../../../game/tower'
import { compareGear, equipForm, gearView, SLOTS } from '../../../game/treasures'
import { basePower } from './journey'
import type { Choice, PanelProps, Sheet, Stock } from './Panels'

const titles = { trial: '试影', axes: '十三项对照', box: '共修兵匣', pills: '为下一战备丹',
  log: '登塔战簿', inventory: '行囊 · 实物来处' }

function Trial({ form, style }: Choice) {
  const [shape, pick] = useState<CrowdShape>('溪径')
  const report = useMemo(() => simulateBattle(crowdBattle(shape, form, style)), [shape, form, style])
  return <>
    <div className="tw-heading"><h3>{shape} · {form}{style} · {BATTLE_MOVES[form][style].name}</h3>
      <span>{report.won ? '清场' : '未清场'} · {+report.seconds.toFixed(2)} 秒</span></div>
    <p>零耗丹，不发首赏。六桩同尺，固定普攻 100，守位留神通，专看普通招式。</p>
    <div className="tw-grid">{CROWDS.map(s =>
      <button key={s} aria-pressed={s === shape} onClick={() => pick(s)}>{s}</button>)}</div>
    <dl className="tw-figures">
      <div><dt>累计伤害</dt><dd>{+report.damage.toFixed(2)}</dd></div>
      <div><dt>首破一敌</dt><dd>{report.firstKill === null ? '未破' : +report.firstKill.toFixed(2) + ' 秒'}</dd></div>
      <div><dt>余敌</dt><dd>{report.remaining} 体</dd></div>
    </dl>
    <h3>逐击去向</h3>
    <ol className="tw-lines">{report.events.map((event, i) =>
      <li key={i}><span>{+event.seconds.toFixed(2)} 秒 · {event.kind}</span>
        <span>{event.target ? event.name + '　' + +event.actual.toFixed(2) : '落空'}</span></li>)}</ol>
  </>
}

function Comparison({ state, choice: { form, style } }: PanelProps) {
  const { axes } = compareGear(state.gear, form, style, basePower)
  const piece = gearView(equipForm(state.gear, form, style)).equipped.find(x => x.slot === '兵器')!
  return <>
    <p>同取起力 {basePower}，不排总分。{piece.name}物上 {piece.stars} 星 {piece.temper} 淬，
      在此位可发挥 {piece.z} 星 {piece.d} 淬。</p>
    <div className="tw-axes">
      <div><b>对照</b><b>在身</b><b>试案</b></div>
      {axes.map(row => <div key={row.axis} data-diff={row.before !== row.after}>
        <b>{row.axis}</b><span>{row.before}</span><span>{row.after}</span>
      </div>)}
    </div>
  </>
}

function Armory({ state, send, blocked }: PanelProps) {
  const { box, trained, equipped, soul, stone } = gearView(state.gear)
  const n = box + 1
  return <>
    <h3>兵匣 {box} / 10 · 尚有 {soul} 魄、{stone} 石</h3>
    <p>实战所练，留在这一位。新器能借旧底子，赠出、炼魄只看物上星淬。温养后，驻守须用新装复证。</p>
    <div className="tw-axes">
      <div><b>五实位</b><b>物上</b><b>可发挥</b></div>
      {SLOTS.map(slot => {
        const item = equipped.find(p => p.slot === slot)
        return <div key={slot}><b>{slot}</b>
          <span>{item ? `${item.name} · ${item.stars} 星 ${item.temper} 淬` : '未挂'}</span>
          <span>{item ? `${item.z} 星 ${item.d} 淬` : '无'}</span></div>
      })}
    </div>
    <button className="tw-primary tw-wide" data-action="upgrade" onClick={() => send(['box'])}
      disabled={blocked || !trained || n > 10 || soul < n * 8 || stone < n * 12}>
      {n > 10 ? '兵匣已满' : `升至 ${n} 级 · 用 ${8 * n} 魄、${12 * n} 石`}
    </button>
  </>
}

function Expedition({ state: { frontier: f } }: PanelProps) {
  const last = f.last
  return <>
    <p>已候 {f.waitSeconds} 秒，累计抵路 {f.spentSeconds} 秒。初见停在门外，亲赴省去本层未走的路，实战一刻不少。</p>
    {last && <p>最近第 {last.floor} 层 · {last.via === 'repeat' ? '复战' : last.via === 'enter' ? '亲赴' : '托推'}
      {last.outcome === 'loss' ? '未胜' : '通过'} · {last.triggers.length ? '实耗 ' + last.triggers.map(t => t.name).join('、') : '未耗战丹'}</p>}
    {f.lastDefeat && <p>上次败退：第 {f.lastDefeat.floor} 层，{f.lastDefeat.reason}。
      {f.lastDefeat.events.slice(-4).map(e => `${(e.tick / 120).toFixed(2)} 秒 ${e.name}·${e.kind}`).join('，')}</p>}
    <h3>当世已过 {f.cleared} 层</h3>
    <ol className="tw-lines">{[...f.route].reverse().map(step => <li key={step.floor}>
      <span>{step.floor} 层 · {step.outcome === 'fast' ? '速行' : step.via === 'enter' ? '亲赴' : '托推'}</span>
      <span>路 {step.roadSeconds} 秒 · 抵 {step.savedSeconds} 秒 · 战 {+(step.ticks / 120).toFixed(2)} 秒</span>
    </li>)}</ol>
  </>
}

function Inventory({ stock }: { stock: Stock }) {
  const rows = [...new Set(['旧鳞', '火晶', '寒髓', '寒莲', ...Object.keys(stock.prizes), ...Object.keys(stock.routes)])]
  return <>
    <p>按可用的实物逐件核对。首赏、驻守和浅岸三笔各有去处，不能拿一次首赏当作稳定产出。</p>
    <div className="tw-axes tw-bag">
      <div><b>实物</b><b>首赏</b><b>镇妖</b><b>浅岸</b></div>
      {rows.map(key => <div key={key}><b>{key}</b><span>{stock.prizes[key] ?? 0}</span>
        <span>{stock.routes[key] ?? 0}</span><span>{stock.shore[key] ?? 0}</span></div>)}
    </div>
  </>
}

interface DetailProps extends PanelProps {
  sheet: Sheet
  opener: HTMLButtonElement
  close: () => void
  choosePills: (value: string[]) => void
}

export function Details(props: DetailProps) {
  const { sheet, close, opener, pills, choosePills, state } = props
  const heading = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const [draft, edit] = useState(pills)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('button')?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      opener.focus({ preventScroll: true })
    }
  }, [opener])
  // A focused upgrade can become disabled as soon as the transaction
  // begins. Keep keyboard focus inside the modal throughout publication.
  useLayoutEffect(() => {
    const dialog = ref.current!
    if (!dialog.contains(document.activeElement)) dialog.querySelector('button')?.focus({ preventScroll: true })
  }, [props.blocked])
  return <dialog ref={ref} className="tw-sheet" aria-labelledby={heading}
    onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div>
      <header><h2 id={heading}>{titles[sheet]}</h2>
        <button data-action="close" aria-label="关闭" onClick={close}>关</button></header>
      <div data-local-scroll="" className="tw-scroll">
        {sheet === 'axes' && <Comparison {...props} />}
        {sheet === 'trial' && <Trial {...props.choice} />}
        {sheet === 'box' && <Armory {...props} />}
        {sheet === 'log' && <Expedition {...props} />}
        {sheet === 'inventory' && <Inventory stock={props.stock} />}
        {sheet === 'pills' && <>
          <p>这里只列试案。亲赴时锁定至多两枚，同类只取药效较强的一枚。首刻或触发才实扣，未动即退，托推不耗。</p>
          <div className="tw-grid tw-pills">{gearView(state.gear).pills.map(p => {
            const on = draft.includes(p.id)
            return <button key={p.id} data-action={'pill-' + p.id} aria-pressed={on}
              disabled={!on && (!p.count || draft.length === 2)}
              onClick={() => edit(on ? draft.filter(id => id !== p.id) : [...draft, p.id])}>
              {p.name} · {p.grade}<small>{p.immediate ? '首刻' : '触发'} · 余 {p.count}</small>
            </button>
          })}</div>
          <button data-action="prep" className="tw-primary tw-wide"
            onClick={() => { choosePills(draft); close() }}>带回预选 · {draft.length} / 2</button>
        </>}
      </div>
    </div>
  </dialog>
}

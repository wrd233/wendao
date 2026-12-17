import { TOWERS } from '../../../data/caveDao/defenseData'
import { previewLinks, sellValue, specFor, TICKS } from '../../../engine/caveDao/defenseField'
import type { Command, Defense, Link, Tower, TowerKind } from '../../../engine/caveDao/defenseTypes'
import { anchor, extent, lotusLayout } from './valleyHands'
import { project, type ValleyView } from './valleyView'

const forms = ['camp', 'sword', 'cannon', 'rune'] as const
const names = { camp: '剑营', sword: '剑台', cannon: '雷炮', rune: '玄符' }
const skill = { camp: '三傀拦路', sword: '快剑对空', cannon: '群轰地面', rune: '破甲对空' }
const arts = {
  camp: ['反伤自愈', '双剑追杀'], sword: ['缠藤淬毒', '远狙重创'],
  cannon: ['四连青雷', '留火四息'], rune: ['传敌回头', '削抗化兔'],
}
export const ranks = ['空基', '一阶', '二阶', '三阶', '四阶']
export const bonds: Record<Link['kind'], string> = {
  frost: '水生木·护傀', blaze: '木生火·燎原', tide: '金生水·疾符', blade: '双剑·共鸣',
}

type Petal = {
  name: string; line: string; detail: string; price: number; slot: number
  action: 'upgrade' | 'evolve' | 'rally' | 'sell' | 'build'; command?: Command
  kind?: TowerKind; branch?: 0 | 1; bonus?: string
}

function blossoms(g: Defense, pad: number, tower: Tower | undefined): Petal[] {
  if (!tower) return forms.map((kind, slot) => {
    const { name, cost, desc } = TOWERS[kind][0]
    const links = previewLinks(g, pad, kind)
    return {
      action: 'build', kind, name: names[kind], detail: name + ' · ' + desc, price: cost, line: skill[kind],
      slot, command: { type: 'build', pad, kind }, bonus: links.length ? bonds[links[0].kind] : undefined,
    }
  })
  const kind = tower.kind, level = tower.level
  const petals: Petal[] = []
  if (level < 3) {
    const to = TOWERS[kind][level]
    petals.push({ action: 'upgrade', slot: 0, price: to.cost, name: '升' + ranks[level + 1], detail: to.desc,
      line: kind === 'camp' ? '强身固守' : '加重攻势', command: { type: 'upgrade', pad } })
  } else if (level === 3) {
    for (const branch of [0, 1] as const) {
      const to = TOWERS[kind][3 + branch]
      petals.push({ action: 'evolve', slot: branch ? 1 : 3, branch, price: to.cost, name: to.name,
        line: arts[kind][branch], detail: to.desc, command: { type: 'upgrade', pad, branch } })
    }
  }
  if (kind === 'camp') petals.push({ action: 'rally', slot: level === 3 ? 0 : 3, price: 0,
    name: '移旗', line: '重设集结', detail: '在青圈内另选一处山道，剑傀即刻改道。' })
  petals.push({ action: 'sell', slot: 2, price: -sellValue(g, tower),
    name: '拆除', line: '灵气归还', detail: '收回这处的仙塔，留一座空阵基。', command: { type: 'sell', pad } })
  return petals
}

interface Props {
  game: Defense
  view: ValleyView
  pad: number
  only?: TowerKind
  cancel: () => void
  rally: () => void
  send: (command: Command) => void
}

export function ValleyLotus({ game, view, pad, only, cancel, rally, send }: Props) {
  const tower = game.towers.find(t => t.pad === pad)
  const sealed = Math.ceil((tower?.sealed ?? 0) / TICKS)
  const here = project(view, game.map.pads[pad])
  const wheel = lotusLayout(view, here)
  const petals = blossoms(game, pad, tower)
  const moved = Math.hypot(here.x - wheel.x, here.y - wheel.y) > 22
  const label = tower ? specFor(tower).name + ' · ' + ranks[tower.level] : '落塔于此'
  return <div className="vyl-lotus" role="group" aria-label={label} data-wheel={pad}
    onClick={event => { if (!only && event.target === event.currentTarget) cancel() }}>
    <svg aria-hidden="true" width={view.width} height={view.height}>
      {moved && <g stroke="#f5d689" fill="none">
        <path d={'M' + here.x + ',' + here.y + 'L' + wheel.x + ',' + wheel.y} strokeDasharray="5 4" />
        <circle cx={here.x} cy={here.y} r="15" />
      </g>}
      <g transform={'translate(' + wheel.x + ' ' + wheel.y + ') scale(' + wheel.dx / 100 + ' ' + wheel.dy / 95 + ')'}
        stroke="#c3bb83" fill="none">
        <ellipse rx="108" ry="108" strokeDasharray="13 5 1 5" opacity=".65"/>
        <ellipse rx="67" ry="67" opacity=".5"/>
        {Array.from({length: 8}, (_, i) =>
          <path key={i} d="M0 -20Q-34 -43 0 -97 Q34 -43 0 -20Z" transform={'rotate(' + (22.5 + 45 * i) + ')'}
            fill="#175048" opacity=".76" />)}
      </g>
    </svg>
    <button className="vyl-hub" type="button" onClick={cancel} data-action="cancel"
      style={anchor(wheel)} aria-label={'收起轮盘 · ' + label} disabled={!!only}>
      <span>{sealed ? '封 ' + sealed + '秒' : tower ? ranks[tower.level] : '落阵'}</span><i>收起</i>
    </button>
    {petals.map(p => {
      const allowed = !only || p.kind === only
      const short = p.price > game.qi
      return <button type="button" key={p.slot} style={extent(wheel.spots[p.slot])} className="vyl-petal"
        data-build={p.kind} data-branch={p.branch} data-action={p.action} data-bond={!!p.bonus}
        data-short={short} data-cost={p.price} title={p.detail}
        disabled={!allowed || short || !!sealed}
        onClick={() => p.command ? send(p.command) : rally()}
        aria-label={p.detail + (p.bonus ? ' · ' + p.bonus : '') +
          (p.price ? (p.price < 0 ? ' 还' : ' 需') + Math.abs(p.price) + '灵气' : '')}>
        <b>{p.name}</b>
        <span>{p.bonus || p.line}</span>
        {!!p.price && <strong>{p.price < 0 ? '+' : ''}{Math.abs(p.price)} <small>气</small></strong>}
      </button>
    })}
    {tower && view.height > 500 && <div className="vyl-picked" style={{
      left: wheel.x, top: wheel.y > view.height / 2 ? wheel.y - wheel.dy - 80 : wheel.y + wheel.dy + 43,
    }}>{label}{tower.sealed > 0 ? ' · 封印中' : ''}</div>}
  </div>
}

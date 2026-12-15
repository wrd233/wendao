import { useState } from 'react'
import {
  ASPECTS, MERIDIANS, REALMS, SMALL_CIRCUIT, aspectCandidates, growthView, hasCircuit,
  isOrdinaryTarget, ordinaryThunder, type Growth,
} from '../../game/cultivation'
import { breathMs, personalView, rebirthTerms, trialPending, type Transfer } from '../app/personal'
import { defense, requiredProof } from '../app/personalGates'
import { Action, Acts, Heading, Line, quantity } from './controls'
import { Heaven } from './DomainPersonalHeaven'
import type { SceneProps } from './sceneTypes'

function duration(ms: number) {
  if (ms < 60_000) return Math.ceil(ms / 1000) + ' 秒'
  if (ms < 3_600_000) {
    const seconds = Math.ceil(ms / 1000)
    return Math.floor(seconds / 60) + ' 分' + (seconds % 60 ? ' ' + seconds % 60 + ' 秒' : '')
  }
  return (ms / 3_600_000).toFixed(1) + ' 小时'
}

function wards(g: Growth) {
  const target = g.r + 1
  if (!isOrdinaryTarget(target)) return []
  return (['self', 'amulet', 'mind'] as const).map((id, index) => {
    const label = ['纯自守', '护器', '护识'][index]
    try {
      const storm = ordinaryThunder(target, defense(g, id), g.fate === '雷劫道体')
      const detail = storm.mindLocked ? ' · 最多付 ' + storm.mindLocked + ' 识' : ''
      return { id, label, detail, forecast: storm.success ? String(storm.remaining) : '不足，差 ' + storm.shortfall }
    } catch { return { id, label, detail: '', forecast: null } }
  })
}

function Breath({ game, run, canWrite, label = '吐纳' }: SceneProps & { label?: string }) {
  const ms = breathMs(game)
  return ms ? <>
    <Acts><Action primary name="p-breathe" data-testid="p-breathe" disabled={!canWrite}
      onClick={() => void run({ kind: 'advance', ms })}>{label} · {duration(ms)}</Action></Acts>
    <p className="lj-quiet">受控推进到下一处停点。未见过的劫，等你亲自来渡。</p>
  </> : <p className="lj-quiet">先作眼前的选择。静养中可亲自安排行气，恢复满效时段。</p>
}

function Meridians({ game, run, canWrite }: SceneProps) {
  const g = game.personal.self.growth
  const send = (action: string) => void run({ kind: 'personal', action })
  const view = growthView(g)
  const point = SMALL_CIRCUIT.find(name => !g.opened.includes(name))
  const list = Object.entries(MERIDIANS).filter(([name, node]) =>
    !g.opened.includes(name) && node.min <= g.r && node.parents.every(n => g.opened.includes(n)))
  return <>
    <Line label="小周天" value={SMALL_CIRCUIT.map(n => g.opened.includes(n) ? '◆' : '◇').join(' ')} />
    {point && <p className="lj-quiet">每穴用十五气，通完六穴再蓄破境之气。</p>}
    <div className="lj-options">{list.map(([node, row]) => {
      const id = node === point ? 'p-point' : 'p-point-' + node
      return <Action key={node} name={id} data-testid={id} primary={node === point}
        disabled={!canWrite || view.freeQi < row.cost} onClick={() => send('贯通:' + node)}>
        通{node} · {quantity(row.cost)} 气</Action>
    })}</div>
    {g.r >= 2 && <>
      <Line label="经脉导流" value={g.route ?? '未选'} />
      <div className="lj-options">{['聚气', '运剑', '凝神'].map(n => <Action name={'p-route-' + n} key={n}
        aria-pressed={g.route === n} disabled={!canWrite || g.route === n} onClick={() => send('导流:' + n)}>{n}</Action>)}</div>
      {g.opened.includes('任督大周天') && <Acts>{['剑脉', '聚灵', '霸体', '雷神'].map(n =>
        <Action key={n} name={'p-cycle-' + n} aria-pressed={g.cycle === n} disabled={!canWrite || g.cycle === n}
          onClick={() => send('周天:' + n)}>{n}周天</Action>)}</Acts>}
      {g.r >= 4 && (g.opened.includes('手阳明') || g.opened.includes('足阳明')) &&
        <Acts>{['气', '剑', '识'].map(n => <Action key={n} name={'p-pattern-' + n} aria-pressed={g.pattern === n}
          disabled={!canWrite || g.pattern === n} onClick={() => send('刻纹:' + n)}>刻{n}纹</Action>)}
          <Action name="p-deepen" disabled={!canWrite || g.depth >= 20}
            onClick={() => send('深纹')}>加深 · {g.depth + 1} 层</Action>
        </Acts>}
    </>}
  </>
}

function Matter(props: SceneProps) {
  const { game, run, canWrite } = props
  const { self, spring } = game.personal
  const waiting = requiredProof(self)
  const send = (action: string) => void run({ kind: 'personal', action })
  if (waiting === '入世') {
    if (!spring) return <Acts><Action name="p-journey" primary disabled={!canWrite}
      onClick={() => send('寻泉')}>去看山外荒泉</Action></Acts>
    if ((spring.flowingAt ?? spring.arrival) > game.time) return <Breath {...props} label={spring.flowingAt ? '等过一轮' : '走至荒泉'} />
    if (spring.regrowth) return <Acts><Action name="p-test-spring" primary disabled={!canWrite}
      onClick={() => send('验泉')}>下湾已生新芽 · 验看两岸</Action></Acts>
    return <>
      <p className="lj-lead">上泽五股，下湾一股。两边都至少要三股水。</p>
      <Acts>{['挪一股', '挪两股'].map(n => <Action name={'p-spring-' + n} key={n}
        disabled={!canWrite} onClick={() => send(n)}>{n}往下湾</Action>)}</Acts>
    </>
  }
  if (!waiting) return null
  const [order, text] = {
    立界: ['封界', '四股入内，两股留外，收门验一息'],
    初境: ['复现', '同相归一 · 引气入石，再换石回流'],
    入法: ['两脉', '两脉合供，再收起比照'],
  }[waiting]
  return <Acts><Action primary name="p-proof" disabled={!canWrite} onClick={() => send(order)}>{text}</Action></Acts>
}

function Gate(props: SceneProps) {
  const { game, canWrite, run, go } = props
  const { self } = game.personal
  const { growth: g, gates } = self
  const send = (action: string) => void run({ kind: 'personal', action })
  if (g.r === 10) return <Acts><Action primary name="p-to-heaven" onClick={() => go('heaven')}>临天门 · 看九霄仙劫</Action></Acts>
  if (requiredProof(self)) return <Matter {...props} />
  if ((g.r === 3 || g.r === 4) && !gates.mirrored.includes(g.r === 3 ? 4 : 5)) {
    const options = g.r === 3
      ? [['即用', '来多少，用多少'], ['后留', '留给末段'], ['中留', '首段留一给中段']]
      : [['偏用', '前路先取六份'], ['分用', '前路四份，后路三加一']]
    return <>
      <h2>{g.r === 3 ? '合流镜关' : '分念镜关'}</h2>
      <p className="lj-lead">{g.r === 3 ? '三段来气三、一、四。如何使每段都守住两份？' :
        '两路各需四份，三段供四、三、二。前路赶不上末段，后路赶不上首段。'}</p>
      <Acts>{options.map(([k, label]) => <Action key={k} name={'p-mirror-' + k}
        disabled={!canWrite} onClick={() => send('问心:' + k)}>{label}</Action>)}</Acts>
    </>
  }
  if (g.r === 3) {
    const seen = aspectCandidates(gates)
    return <>
      <h2>九丹相 · 今生只择一相</h2>
      <p className="lj-quiet">以自守渡雷，过关后凝丹。无亲证的相仍可查看来处。</p>
      {game.activities.tower.exploration.stele.mode === 'groove' && !game.personal.guess && <>
        <p className="lj-quiet">碑上两深一浅，试石回槽已留水。下次改水后，你猜能留下多少？</p>
        <Acts>{['一', '二'].map(n => <Action name={'p-guess-' + n} key={n}
          disabled={!canWrite} onClick={() => send('辨迹:' + n)}>留{n}份</Action>)}</Acts>
      </>}
      {(Object.keys(ASPECTS) as (keyof typeof ASPECTS)[]).map(name =>
        <div className="lj-line" key={name}>
          <Action name={'p-aspect-' + name} disabled={!canWrite || !seen.includes(name)}
            onClick={() => send('凝丹:' + name)}>{seen.includes(name) ? '凝' : ''}{name}</Action>
          <span className="lj-quiet">{seen.includes(name) ? ASPECTS[name].effect : ASPECTS[name].trigger}</span>
        </div>)}
    </>
  }
  const options = wards(g)
  return <>
    <h2>{REALMS[g.r + 1].realm}九雷</h2>
    {options.map(o => <Line key={o.id} label={o.label + '余量'}
      value={o.forecast === null ? '无可用真器' : o.forecast + o.detail} />)}
    <p className="lj-quiet">余量指九击后的道基耐受。护器拦末击，护识按预排扣实识。</p>
    <Acts>{options.map(({ id, label, forecast }) => <Action name={'p-' + id} key={id} data-testid={'p-' + id}
      primary={id === (g.r === 1 ? 'self' : 'mind')} disabled={!canWrite || forecast === null}
      onClick={() => send('九雷:' + id)}>{label}渡雷</Action>)}</Acts>
  </>
}

function Cultivation(props: SceneProps) {
  const { game, canWrite, go, run } = props
  const p = game.personal
  const { growth: g, gates, road } = p.self
  const view = growthView(g)
  const busy = trialPending(p) || g.r === 11
  const roadActive = !!road && road.status !== 'recovered'
  const send = (action: string) => void run({ kind: 'personal', action })
  const points = g.r === 1 && !hasCircuit(g)
  return <>
    <Heading mark={personalView(game).realm + ' · ' + (gates.aspect ?? '尚未凝丹')} title="修行与破境" />
    <Line label="灵气" value={quantity(g.qi) + (view.nextQi ? ' / ' + quantity(view.nextQi) : '')} />
    <Line label="神识" value={quantity(g.mind) + ' / ' + quantity(view.mindCap)} />
    <p className="lj-quiet" role="status">{p.note}</p>
    {busy ? <Acts><Action name="p-heaven" onClick={() => go('heaven')}>回天门</Action></Acts>
      : roadActive ? <Acts><Action name="p-road" onClick={() => go('rebirth')}>去看熟路与天命</Action></Acts>
        : <>
          {view.atGate ? <Gate {...props} /> : (!points || view.gapQi > 0) && <Breath {...props} />}
          {g.r > 0 && <Meridians {...props} />}
          <div className="lj-register">
            <Line label="每秒灵气" value={quantity(view.qiRateMicro / 1e6)} />
            <Line label="底蕴" value={quantity(g.foundation) + ' / ' + quantity(view.foundationCap)} />
            <Line label="同阶凝露 · 炼体" value={view.dewCount + ' 滴 · ' + view.bodyCount + ' 淬'} />
          </div>
          <p className="lj-quiet">关前底蕴存满后，余气归于{g.outlet}。</p>
          <Acts>{['凝露', '淬体'].map(n => <Action key={n} name={'p-outlet-' + n}
            disabled={!canWrite || g.outlet === n} aria-pressed={g.outlet === n} onClick={() => send(n)}>余气{n}</Action>)}
            <Action name="p-dew" disabled={!canWrite || !view.dewCount || !view.gapQi}
              onClick={() => send('用露')}>用一滴凝露</Action></Acts>
          {g.r >= 2 && <Acts><Action name="p-cave" onClick={() => go('cave')}>入洞府</Action>
            {g.r >= 5 && <Action name="p-turn" onClick={() => go('rebirth')}>照因果镜</Action>}</Acts>}
        </>}
  </>
}

function RebirthScene(props: SceneProps) {
  const { game, run, canWrite, go } = props
  const p = game.personal
  const { growth: g, fate, road, life } = p.self
  const [choice, choose] = useState<Transfer | null>(null)
  const send = (action: string) => void run({ kind: 'personal', action })
  const request = choice && rebirthTerms(game, choice)
  const lujin = game.start === 'lujin' && life === 1 && game.evening.gift.canChoose
  return <>
    <Heading mark={'第 ' + life + ' 世 · 道果 ' + p.self.fruit} title="因果镜 · 轮回" />
    <p className="lj-quiet">{p.note}</p>
    {!!personalView(game).sealedStones && <p className="lj-quiet">芦津旧约另封九百石，待镜中择剑或携石；不计随身可用。</p>}
    {g.r === 11 || trialPending(p)
      ? <Acts><Action name="p-return-sky" onClick={() => go('heaven')}>在天门查看归途</Action></Acts>
      : fate && !fate.chosen ? <>
        <p className="lj-lead">余韵、天生、宿缘。此身只择一席。</p>
        {fate.seats.map(seat => <div className="lj-line" key={seat.kind}>
          <Action name={'p-fate-' + seat.kind} disabled={!canWrite} onClick={() => send('择命:' + seat.fate)}>
            {seat.kind} · {seat.fate}</Action><span className="lj-quiet">{seat.reason}</span></div>)}
        <Acts><Action name="p-reroll" disabled={!canWrite || p.self.fruit < 5} onClick={() => send('重推')}>五果重推</Action></Acts>
      </> : road && road.status !== 'recovered' ? <>
        <Line label="今生天命" value={fate?.chosen ?? '未定'} />
        <Line label="旧路止于" value={REALMS[road.target.r].name + ' · 第' + (road.target.s + 1) + '重'} />
        <p className="lj-quiet">只循历世已过之关，不会代渡九霄仙劫。</p>
        <Breath {...props} label="循旧路复境" />
      </> : lujin ? <Acts><Action primary name="p-lujin" onClick={() => go('mirror')}>先定候潮与九百石的去向</Action></Acts>
      : g.r < 5 ? <p className="lj-lead">元婴起可主动兵解。眼下不必舍去此身。</p>
        : <>
          <p className="lj-lead">一格行囊，旧财与真器不可兼带。选后先看交割，再由你落笔。</p>
          <div className="lj-options">{([['leave', '留业'], ['stones', '携石'], ['sword', '候潮'], ['jade', '山月玉']] as const)
            .map(([k, label]) => <Action key={k} name={'p-carry-' + k} aria-pressed={choice === k}
              onClick={() => choose(k)}>{label}</Action>)}</div>
          {request && <>
            <Line label="当世实结" value={'道果 +' + request.credit} />
            <Line label="随身钱袋" value={(request.preview.plan.carryStones ?? 0) + ' 石 · 另有新身初资 75 石'} />
            <p className="lj-quiet">余财与未携的随身物留业。天命重择，沿已证旧关复境。确认后不能撤销。</p>
            {request.blockers.map(b => <p key={b} className="lj-cost">{b}</p>)}
            <Acts><Action name="p-rebirth-cancel" onClick={() => choose(null)}>合镜</Action>
              <Action name="p-rebirth-sign" primary disabled={!canWrite || !!request.blockers.length}
                onClick={() => { send('确认兵解:' + choice); choose(null) }}>确认兵解</Action></Acts>
          </>}
        </>}
    {p.self.archive.slice(-3).map(item => <Line key={item.life} label={'第 ' + item.life + ' 世已结'}
      value={REALMS[item.peak.r].name + ' · 道果 +' + item.gain} />)}
  </>
}

export function DomainPersonal({ scene, ...props }: SceneProps & { scene: 'cultivation' | 'rebirth' | 'heaven' }) {
  return scene === 'cultivation' ? <Cultivation {...props} /> :
    scene === 'heaven' ? <Heaven {...props} /> : <RebirthScene {...props} />
}

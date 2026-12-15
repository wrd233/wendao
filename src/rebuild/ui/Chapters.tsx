import { FROST_HZ, frostSignal, type FrostReport } from '../../game/combat'
import { qing } from '../../game/relationships'
import { Action, Acts, Heading, Line, quantity, type Frame } from './controls'
import {
  fieldStops, firstReturn, hitLabel, iceMarks, latestDelivery, nameOf, opening, paths, rematch, seconds, swordLine,
} from './evening'
import { canWrite, type Reading } from './demo'

type ChapterProps = {
  frame: Frame
  reading: Reading
  playing: boolean
  seek: (step: number) => void
}

function Gauge({ name, hp, max }: { name: string; hp: number; max: number }) {
  return <div className="lj-gauge">
    <Line label={name} value={quantity(hp) + ' / ' + quantity(max)} />
    <meter aria-label={name + '气血'} min={0} max={max} value={hp} />
  </div>
}

function Stock({ reading }: { reading: Reading }) {
  const { herbs, pills, inProcess, remaining, state } = reading.game.production
  const busy = remaining ? '在制 ' + inProcess + ' 株 · 余 ' + seconds(remaining) + ' 秒' :
    !state.growing ? '未播种' : state.automatic ? '待料' : '已撤令'
  return <>
    <Line label="山居药库" value={'青灵草 ' + herbs + ' · 聚气丹 ' + pills} />
    <Line label="炉中" value={busy} />
  </>
}

function Dispatch({ reading }: { reading: Reading }) {
  const recent = latestDelivery(reading.view.snapshot.world.receipts)
  return <Action name="receipt" className="lj-recent">
    <span>{recent ? seconds(recent.at) + ' 秒 · ' + recent.action : '自山居到芦津'}<b>长生录账本 ›</b></span>
    {recent && <small>{recent.effect}</small>}
  </Action>
}

function Home({ reading }: { reading: Reading }) {
  const { production: p, gift, combat: { reports } } = reading.game
  const win = reports.late
  return <>
    <Heading mark="芦津仙山 · 初春" title={gift.settlement ? '再过芦津' : '一夜归山'} />
    <p className="lj-lead">{!p.state.growing ? '山下潮声渐近。药坡的两股泉水，正等你落种。' :
      p.remaining ? '炉里添了两株青灵草，离出丹还余 ' + seconds(p.remaining) + ' 秒。' :
        p.pills !== '0' ? '瓷瓶已封，药香还在。聚气丹 ' + p.pills + ' 枚，已收入山居药库。' :
          p.state.automatic ? '灵田已种下，两株青灵草够开一炉。' : '续炉之约已撤，新草留在库里。'}</p>
    <div className="lj-register">
      <Action name="cave" primary className="lj-line lj-main-way">
        <span>洞府炉田</span><strong>青灵草 {p.herbs} · 聚气丹 {p.pills} ›</strong>
      </Action>
      <Line action="fight" label="寒潭旧战" value={win ? '迟归试胜 · ' + win.seconds + ' 秒' : '照水败 · ' + reports.original.seconds + ' 秒'} />
      <Line action="book" label="物篇与因果镜" value={'剑归' + nameOf(gift.owner) + ' · ' + gift.stones + ' 石'} />
    </div>
    <p className="lj-quiet">{swordLine(gift)}{gift.settlement ? '新身' : '私财'} {gift.stones} 石。</p>
    <Dispatch reading={reading} />
  </>
}

function Field({ reading }: { reading: Reading }) {
  const { production: p, targets } = reading.game
  const locked = !canWrite(reading)
  const stops = fieldStops(p.at, targets.next)
  return <>
    <Heading mark={'洞府炉田 · 第 ' + seconds(p.at) + ' 秒'} title={!p.state.growing ? '在药坡落种' :
      p.remaining ? '丹火未歇' : p.pills !== '0' ? '开炉闻香' : '泉水入田'} />
    <Stock reading={reading} />
    {!p.state.growing ? <>
      <p className="lj-lead">种下青灵草，收满两株就开炉。成丹归你，不必另领。</p>
      <Acts><Action name="seed" disabled={locked} primary>确认播种续炉</Action></Acts>
    </> : <>
      <p className="lj-quiet">
        {targets.next && <>下一变动在 {seconds(targets.next)} 秒。</>}
        {targets.firstPill && <>首丹预计在 {seconds(targets.firstPill)} 秒。</>}
        {!p.state.automatic && <>只收草，不再开新炉。</>}
      </p>
      <div className="lj-stops" role="group" aria-label="从播种起，推进至指定秒数">
        {stops.map((target, i) => <Action name={'advance-' + seconds(target)} key={target.value}
          disabled={locked} primary={i === 0}>至 {seconds(target)} 秒</Action>)}
      </div>
      <Acts>
        {p.state.automatic && BigInt(p.at.value) < 400000n &&
          <Action name="cancel-400" disabled={locked}>到 400 秒撤令留草</Action>}
        {!p.state.automatic && <Action name="resume" disabled={locked}>下一毫秒恢复续炉</Action>}
        <Action name="home">归山</Action>
      </Acts>
    </>}
    <p className="lj-quiet">此处按播种后秒数推进。离山归来另按墙钟核算，不重复发丹。</p>
    <Dispatch reading={reading} />
  </>
}

function HistoryNote({ reading }: { reading: Reading }) {
  return <p className="lj-quiet">{reading.absentSword ? '旧卷没有候潮实物。' : swordLine(reading.game.gift)}旧战试影，不发真赏。</p>
}

function Frost({ frame, reading }: Pick<ChapterProps, 'frame' | 'reading'>) {
  const { reports: { original, late }, mark } = reading.game.combat
  const traces = iceMarks(original)
  const selected = traces[frame.trace]
  const early = firstReturn(original)
  const delay = firstReturn(rematch)
  const locked = !canWrite(reading)
  const resumable = mark.style === '迟归' && mark.step > 0 && mark.step < rematch.events.length
  return <>
    <Heading mark={'寒潭旧战 · 照水 · ' + original.seconds + ' 秒败'} title="冰上折锋" />
    <p className="lj-lead">回剑撞冰 {traces.length} 次，沈砚先倒下。玄冥妖尊还余 {original.foeHp} 气血。</p>
    <HistoryNote reading={reading} />
    {late && <Line label="迟归 · 试胜" action="result" value={late.seconds + ' 秒 · 余血 ' + late.selfHp} />}
    <Acts>{frame.late ? <>
      <Action name="battle" disabled={locked} primary>迟归再战</Action>
      <Action name="early">换回照水</Action>
    </> : <>
      <Action name="late" primary>换用迟归</Action>
      {resumable && <Action name="continue">续看第 {mark.step} 击</Action>}
      <Action name="original-report">看原战报</Action>
    </>}</Acts>
    {frame.late && <div className="lj-cadence" aria-label="只改回剑时机">
      <span>照水 · 撞冰<b>{early.seconds} 秒 · {early.amount}</b></span>
      <span>迟归 · 穿隙<b>{delay.seconds} 秒 · {delay.amount}</b></span>
    </div>}
    <p className="lj-quiet">点一处冰痕，查那一剑。</p>
    <div className="lj-traces" aria-label="照水回剑撞冰">
      {traces.map(({ seconds }, i) => <Action name={'ice-' + i} key={seconds}
        aria-label={'第' + (i + 1) + '次撞冰，' + seconds + '秒'} aria-pressed={frame.trace === i}>{seconds}</Action>)}
    </div>
    <p aria-live="polite">{selected.seconds} 秒，{hitLabel(selected)}，只入 {selected.amount}。敌余 {selected.foeHp}。</p>
    <Acts><Action name="hold">留招对照</Action><Action name="book">查真剑</Action></Acts>
  </>
}

function Trial({ reading, playing, seek }: Omit<ChapterProps, 'frame'>) {
  const { mark, reports } = reading.game.combat
  const report = mark.style === '迟归' ? rematch : reports.original
  const hit = report.events[mark.step - 1]
  const end = mark.step >= report.events.length
  const locked = !canWrite(reading)
  return <>
    <Heading mark={'寒潭 · ' + mark.style + ' · ' + FROST_HZ + ' Hz'} title="一剑过潭" />
    {hit && <p className="lj-hit" aria-live={playing ? 'off' : 'polite'}>
      {hit.seconds.toFixed(1)} 秒 · {hitLabel(hit)} <strong>{hit.amount}</strong>
      <span>{frostSignal(hit.tick)}</span>
    </p>}
    <Gauge name="玄冥妖尊" hp={hit?.foeHp ?? opening.foeHp} max={opening.foeHp} />
    <Gauge name="沈砚" hp={hit?.selfHp ?? opening.selfHp} max={opening.selfHp} />
    <div className="lj-track">
      <input type="range" min={1} max={report.events.length} step={1} value={mark.step}
        aria-label="逐击回放" aria-valuetext={'第 ' + mark.step + ' 击'} disabled={locked}
        onChange={e => seek(e.currentTarget.valueAsNumber)} />
      <span>{mark.step} / {report.events.length}</span>
    </div>
    <Acts>
      <Action name="toggle" primary disabled={end || (!playing && locked)}>{playing ? '暂停' : '播放'}</Action>
      <Action name="next" disabled={locked || end}>下一击</Action>
      <Action name="finish" disabled={locked || end}>直达结局</Action>
    </Acts>
    <HistoryNote reading={reading} />
    <Acts><Action name="hold">留招对照</Action><Action name="fight">回寒潭</Action></Acts>
  </>
}

function Win({ report, reading }: { report: FrostReport; reading: Reading }) {
  const openingHit = firstReturn(report)
  const original = reading.game.combat.reports.original
  return <>
    <Heading mark="寒潭 · 迟归试胜" title="剑还，冰已解" />
    <p className="lj-lead">第 {openingHit.seconds} 秒，{hitLabel(openingHit)}，入 {openingHit.amount}。第 {report.seconds} 秒，潭水重归平静。</p>
    <Line label="照水 · 败" value={original.seconds + ' 秒 · 敌余 ' + original.foeHp} />
    <Line label="迟归 · 胜" value={report.seconds + ' 秒 · 余血 ' + report.selfHp} />
    <HistoryNote reading={reading} />
    <Acts><Action name="report" primary>逐击战报</Action><Action name="replay" disabled={!canWrite(reading)}>重放</Action>
      <Action name="home">归山</Action></Acts>
  </>
}

function Book({ reading }: { reading: Reading }) {
  const { gift } = reading.game
  const locked = !canWrite(reading)
  const settled = gift.settlement
  return <>
    <Heading mark="长生录 · 物篇" title="候潮" />
    <p className="lj-lead">{swordLine(gift)}</p>
    <Line label="真剑 · 实持者" value={nameOf(gift.holder)} />
    <Line label={settled ? '新身盘缠' : '沈砚私财'} value={gift.stones + ' 石'} />
    {reading.purse && <p className="lj-quiet">{reading.purse}</p>}
    {settled && <p className="lj-quiet">携入 {settled.carried} 石，初资 {settled.allowance} 石，留药庐 {settled.medicineHouse} 石。</p>}
    <Acts>
      {gift.canReturn ? <Action name="return" disabled={locked} primary>清玄依约还剑</Action> :
        gift.canLend ? <Action name="loan" disabled={locked}>借给清玄</Action> : null}
      {gift.canChoose && (reading.personalGift
        ? <Action name="gift-now" primary disabled={locked}>预览赠剑</Action>
        : <Action name="nav-mirror" primary>照因果镜</Action>)}
      <Action name="source">查来历</Action>
      {settled && <Action name="home" primary>归山</Action>}
    </Acts>
    {settled && <>
      <p className="lj-quiet">旧身已无处分权。可试一笔，看物账如何拒绝，不能强收。</p>
      <Acts><Action name="loan" disabled={locked}>再试借剑</Action><Action name="give" disabled={locked}>再试赠剑</Action></Acts>
    </>}
    <Stock reading={reading} />
    <Dispatch reading={reading} />
  </>
}

function Mirror({ frame, reading }: Pick<ChapterProps, 'frame' | 'reading'>) {
  const { gift } = reading.game
  return <>
    <Heading mark="因果镜 · 一格行囊" title={gift.canChoose ? '谁带走候潮' : '镜中所见'} />
    <p className="lj-lead">{swordLine(gift)}{gift.canChoose ? '来世只能携一物。' : ''}</p>
    <Line label={gift.settlement ? '新身盘缠' : '沈砚私财'} value={gift.stones + ' 石'} />
    {reading.purse && <p className="lj-quiet">{reading.purse}</p>}
    {gift.canChoose ? <>
      <div className="lj-options">
        {(['gift', 'carry'] as const).map(choice =>
          <Action name={choice} key={choice} aria-pressed={frame.inheritance === choice}>
            {frame.inheritance === choice ? '◆ ' : '◇ '}{paths[choice]}
          </Action>)}
      </div>
      <p className="lj-quiet" aria-live="polite">{frame.inheritance === 'gift'
        ? '剑交清玄，携一袋石。' : '真剑随身，旧财全留药庐。'}预览不交割，确认后不能撤销。</p>
      <Acts><Action name="preview" primary disabled={!canWrite(reading)}>预览交割</Action><Action name="book">回书查剑</Action></Acts>
    </> : <>
      <p className="lj-quiet">{gift.borrowed ? '候潮尚在清玄手里，须等他依约归还。' : '这一世已经落笔，不得再次交割。'}</p>
      <Acts><Action name="book" primary>回书查剑</Action></Acts>
    </>}
  </>
}

export function Chapter(props: ChapterProps) {
  const { frame, reading } = props
  const { gift, combat: { reports } } = reading.game
  switch (frame.page) {
    case 'home': return <Home reading={reading} />
    case 'field': case 'cave': return <Field reading={reading} />
    case 'fight': return <Frost frame={frame} reading={reading} />
    case 'play': return <Trial {...props} />
    case 'win': return reports.late && <Win report={reports.late} reading={reading} />
    case 'book':
      if (reading.absentSword) return <>
        <Heading mark="长生录 · 物篇" title="旧卷物证" />
        <p className="lj-lead">未随旧卷迁入候潮，不以图录补发真剑。</p>
        <Acts><Action name="archive" primary>查历世长生录</Action></Acts>
      </>
      return <Book reading={reading} />
    case 'mirror': return <Mirror frame={frame} reading={reading} />
    case 'friend': return reading.absentSword ? <>
      <Heading mark="故人 · 芦津渡" title="清玄" />
      <p>故人尚有自己的选择。旧卷未载候潮，不能凭记忆借赠真剑。</p>
      <Acts><Action name="hall" primary>赴宗门见故人</Action></Acts>
    </> : <>
      <Heading mark="故人 · 芦津渡" title={gift.holder === qing ? '剑与鞘' : '一只空鞘'} />
      <blockquote>“这回不学出剑。<br />我想知道，您在等什么。”</blockquote>
      <p className="lj-lead">清玄抚过自己做的旧鞘，鞘口比候潮宽一线。</p>
      <p className="lj-quiet">{swordLine(gift)}图录记形，剑鞘不是第二柄剑。</p>
      <Acts><Action name="book" primary>查候潮实物</Action><Action name="hall">赴宗门</Action></Acts>
    </>
  }
}

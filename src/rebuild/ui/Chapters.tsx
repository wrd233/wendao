import { Action, Acts, Heading, Line, quantity, type Frame } from './controls'
import { decisions, defeat, ice, trial, victory, waterPlan, type Strike } from './evening'
import type { Projection } from './demo'

function Gauge({ name, hp, max }: { name: string; hp: number; max: number }) {
  return <div className="lj-gauge">
    <Line label={name} value={quantity(hp) + ' / ' + quantity(max)} />
    <meter aria-label={name + '气血'} min={0} max={max} value={hp} />
  </div>
}

function StrikeView({ hit }: { hit: Strike }) {
  return <>
    <p className="lj-hit">{hit.second.toFixed(1)} 秒 · {hit.move}{hit.contact === '常' ? '' : hit.contact}
      <strong> {quantity(hit.amount)}</strong></p>
    <Gauge name="玄冥妖尊" hp={hit.enemy} max={6576} />
    <Gauge name="沈砚" hp={hit.self} max={4800} />
  </>
}

function Rhythm() {
  return <div className="lj-cadence" aria-label="首式两次回剑时机对照">
    <span>照水 · 冰合<b>0.9 秒</b></span><span>迟归 · 冰隙<b>1.6 秒</b></span>
  </div>
}

type ChapterProps = {
  frame: Frame
  model: Projection
  playing: boolean
  seek: (index: number) => void
}

export function Chapter({ frame, model, playing, seek }: ChapterProps) {
  const { page, trace, late, hit, inheritance } = frame
  const { arranged, won, owner, fate, stones, receipts } = model
  const last = receipts.at(-1)
  const proposal = decisions[inheritance]
  switch (page) {
    case 'home': return <>
      <Heading mark="景和五年 · 初春" title="一夜归山" />
      <p className="lj-lead">{arranged ? '炉下又听见水声。三炉已约好，只等两株新草。' : '药炉熄了。循着泉声望去，水还在往田里流。'}</p>
      <div className="lj-register">
        <Line label="离山八小时" value={arranged ? '已约三炉 · 首丹 520 秒' : '收四株 · 成一丹'} />
        <Line label="寒潭旧战" value={won ? '试胜 · 11.6 秒' : '五次回锋撞冰'} action="fight" />
      </div>
      <Acts><Action name="grass" primary>查四株青灵草</Action><Action name="friend">赴清玄之约</Action></Acts>
    </>
    case 'cause': return <>
      <Heading mark="离山八小时 · 药庐" title="四株去了哪里" />
      <p className="lj-lead">收来的四株青灵草，两株已入炉，两株已交船。旧约并没少一株。</p>
      <Line label="炉中二株" value="成一枚聚气丹" />
      <Line label="船上二株" value="北岸 · 已交" />
      <Line label="余草" value="0 株" />
      <p className="lj-quiet">{arranged ? '两股水已改送炉边。三炉已约，首丹 520 秒。' : '原约收四株即停。母株另留，不拿去入炉。'}</p>
      <Acts><Action name="cave" primary>{arranged ? '去洞府看安排' : '去洞府分水'}</Action></Acts>
    </>
    case 'cave': return <>
      <Heading mark="洞府 · 六股泉" title={arranged ? '水已回炉' : '分两股水温炉'} />
      <p className="lj-lead">{arranged ? '已约三炉。首丹在第 520 秒，眼下还没有新丹。'
        : '若把凝石的两股水送回炉边，首丹能早 60 秒。'}</p>
      <Line label="首丹" value={arranged ? '520 秒 · 已安排' : '580 → 520 秒'} />
      <Line label="两株新草" value="从头长 400 秒" />
      <Line label="温炉" value={arranged ? '120 秒' : '180 → 120 秒'} />
      <p className="lj-quiet">代价：{waterPlan.cost}。三炉后恢复凝石。</p>
      {last && <p className="lj-ack" role="status">回执 {last.id} · {decisions[last.choice].imprint}</p>}
      <Acts>
        {arranged ? <><Action name="receipt" primary>查三炉回执</Action><Action name="restore">撤下安排</Action></> :
          <><Action name="water" primary>预览改水</Action><Action name="grass">查旧账</Action></>}
      </Acts>
    </>
    case 'fight': return <>
      <Heading mark="锁妖塔 · 第五十层" title="冰上折锋" />
      <p className="lj-lead">照水七回，五次撞冰。沈砚在第 {defeat.second} 秒倒下，妖尊还余 {defeat.enemy} 气血。</p>
      <Line label="筑基旧战" value="候潮 · 照水" />
      <Line label="原局 · 败" value="沈砚 0 / 4,800" />
      {won && <Line label="仿影 · 试胜" value="11.6 秒 · 余血 1,200" action="result" />}
      <p className="lj-quiet">今身已是元婴。只借旧影试招，不改塔绩，不发奖励。</p>
      <Acts><Action name="traces" primary>查五处冰痕</Action><Action name="book">看当年的剑</Action></Acts>
    </>
    case 'traces': return <>
      <Heading mark="原局 · 照水" title="归剑早了" />
      <div className="lj-traces" aria-label="五处回剑冰痕">
        {ice.map(({ second }, i) => <Action name={'ice-' + i} key={second}
          aria-label={'第' + (i + 1) + '次撞冰，' + second + '秒'} aria-pressed={trace === i}>{second}</Action>)}
      </div>
      <div aria-live="polite">
        <p className="lj-lead">第 {ice[trace].second} 秒，回剑撞冰，只入 <strong>{ice[trace].amount}</strong>。</p>
        <Line label="这一击后 · 敌余" value={quantity(ice[trace].enemy)} />
      </div>
      <Rhythm />
      <p className="lj-quiet">若迟收七拍，剑锋就能从冰隙间穿过。</p>
      <Acts><Action name="kit" primary>翻剑谱</Action></Acts>
    </>
    case 'kit': return <>
      <Heading mark="剑谱 · 只换一式" title="照水与迟归" />
      <p className="lj-lead">{late ? '已换迟归。去剑让出 240，留给回来的一剑。' : '迟归让去剑少用 240，把力气留在回程。'}</p>
      <Line label="照水 · 原量" value="去 576 · 回 384" />
      <Line label="迟归 · 原量" value="去 336 · 回 624" />
      <Rhythm />
      <p className="lj-quiet">同一玄冥妖尊、同一时令，攻体各 480，神通仍在 2.9 秒出手。只改收势。</p>
      <Acts>{late
        ? <><Action name="battle" primary>同敌再战</Action><Action name="early">换回照水</Action></>
        : <><Action name="late" primary>换用迟归</Action><Action name="defeat">看原局</Action></>}
      </Acts>
    </>
    case 'play': return <>
      <Heading mark="同敌试影 · 迟归" title="一剑过潭" />
      <StrikeView hit={trial[hit]} />
      <div className="lj-track">
        <input type="range" min={0} max={trial.length - 1} step={1} value={hit}
          aria-label="逐击回放" aria-valuetext={'第 ' + (hit + 1) + ' 击，' + trial[hit].second + ' 秒'}
          onChange={e => seek(e.currentTarget.valueAsNumber)} />
        <span>{hit + 1} / {trial.length}</span>
      </div>
      <Acts>
        <Action name="toggle" primary>{playing ? '暂停' : '播放'}</Action>
        <Action name="next">下一击</Action><Action name="finish">直达结局</Action>
      </Acts>
      <p className="lj-quiet">仅读预置战报，重放不发奖励。</p>
    </>
    case 'win': return <>
      <Heading mark="芦津演示 · 仿影试胜" title="剑还，冰已解" />
      <p className="lj-lead">第 {trial[1].second} 秒，回剑穿隙，入 {trial[1].amount}。第 {victory.second} 秒，潭水重归平静。</p>
      <Line label="照水 · 败" value="14.4 秒 · 敌余 163.2" />
      <Line label="迟归 · 胜" value={'11.6 秒 · 余血 ' + quantity(victory.self)} />
      <p className="lj-quiet">同敌、同条件。末剑入 {victory.amount}，敌余 0。只记试胜，不改塔绩，不发奖励。</p>
      <Acts><Action name="defeat" primary>回败局</Action><Action name="replay">重放</Action><Action name="friend">赴约</Action></Acts>
    </>
    case 'friend': return <>
      <Heading mark="故人 · 芦津渡" title="一只空鞘" />
      <blockquote>“这回不学出剑。<br />我想知道，您在等什么。”</blockquote>
      <p className="lj-lead">清玄递过自制的旧剑鞘。鞘口比候潮宽一线，里面并没有剑。</p>
      <Line label="空鞘" value="清玄所制 · 非真剑" />
      <Acts><Action name="book" primary>查候潮实物</Action></Acts>
    </>
    case 'book': return <>
      <Heading mark="长生录 · 物篇" title="候潮" />
      <p className="lj-lead">{fate ? decisions[fate].imprint + '。' : '真剑还在沈砚手里。清玄带来的，只是一只空鞘。'}</p>
      <Line label="青竹剑 · 实物" value={'归 ' + owner + ' 持有'} />
      {fate && <Line label="新身盘缠" value={stones + ' 石'} />}
      <p className="lj-quiet">来历：沈砚取竹为剑，题名候潮。自锁妖塔第五层归来，刃间留鳞。</p>
      {won && <p className="lj-quiet">旧影旁注：迟归试胜，非真战绩。</p>}
      {fate && last && <p className="lj-ack">芦津演示 · 回执 {last.id}</p>}
      <Acts>{fate
        ? <><Action name="receipt" primary>复查回执</Action><Action name="home">归山</Action></>
        : <><Action name="mirror" primary>照因果镜</Action><Action name="friend">访清玄</Action></>}
      </Acts>
    </>
    case 'mirror': return <>
      <Heading mark="因果镜 · 尚未落定" title="谁带走候潮" />
      <p className="lj-lead">一柄真剑，一袋灵石，只能带一样。已悟的剑法不占行囊。</p>
      <div className="lj-options">
        {(['gift', 'carry'] as const).map(choice =>
          <Action name={choice} key={choice} aria-pressed={inheritance === choice}>
            {inheritance === choice ? '◆ ' : '◇ '}{decisions[choice].title}
          </Action>)}
      </div>
      <div aria-live="polite">
        <Line label="若落印 · 剑归" value={proposal.owner} />
        <Line label="新身将得" value={proposal.stones + ' 石'} />
        <p className="lj-quiet">现归沈砚，私财 900 石。{inheritance === 'gift' ? '拟携 300，留 600。' : '拟把 900 全留药庐。'}尚未交割。</p>
      </div>
      <Acts><Action name="preview" primary>预览交割</Action><Action name="home">今日留下</Action></Acts>
    </>
    case 'new': return fate && <>
      <Heading mark="芦津演示 · 第二世" title="一身又轻" />
      <p className="lj-lead">{fate === 'gift' ? '舟过芦津。清玄扶了扶腰间的候潮，向你让开半步。' : '渡口依旧。你解下候潮，放在船头。清玄只带走了空鞘。'}</p>
      <Line label="候潮 · 新主" value={owner + ' 持有'} />
      <Line label="新身盘缠" value={stones + ' 石'} />
      <p className="lj-quiet">{decisions[fate].balance}。旧炉已交药庐，旧页只读。</p>
      <p className="lj-ack" role="status">回执 {last?.id} · {decisions[fate].imprint}</p>
      <Acts><Action name="book" primary>回书查剑</Action><Action name="receipt">查回执</Action></Acts>
    </>
  }
}

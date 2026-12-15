import { ArrowRight, Check, ChevronRight, Circle, Cloud, Droplets, Flame, Moon, Sprout } from 'lucide-react'
import {
  ASPECTS, MERIDIANS, REALMS, SMALL_CIRCUIT, aspectCandidates, growthView,
  type Growth,
} from '../../../game/cultivation'
import { fateEffects, familiarPercent, type Rebirth } from '../../../game/rebirth'
import { Button, duration, number } from './controls'
import { breathDuration, openedCount, phaseOf, readMirror, readStorm, wards, type Ward } from './journey'

type Submit = { self: Rebirth; send: (action: string) => void }

export function Breath({ self: { growth: g }, send }: Submit) {
  const stats = growthView(g)
  const stop = g.r === 0 ? '六穴' : g.r === 1 ? '筑基' : g.r === 2 ? '金丹' : '元婴'
  const lines: Record<number, [string, string]> = {
    0: ['引一口山中气', '先修满 150 气，再把余下的气引入六穴。'],
    1: ['百会已合', '循小周天再行一程。两重自凝，最后一关等你亲渡。'],
    2: ['云下初筑基', '山泉已通，下一程要从筑基初期修至圆满，再赴问心镜。'],
    4: ['丹成一粒金', '再走完金丹三重。下一关，试着将一念分给两处。'],
  }
  return <>
    <h2>{lines[g.r][0]}</h2>
    <p>{lines[g.r][1]}</p>
    <div className="g11-gauge">
      <div><span>本重灵气</span><b>{number(g.qi)} <small>/ {number(stats.nextQi)}</small></b></div>
      <meter min={0} max={stats.nextQi} value={g.qi} aria-label="本重灵气"/>
      <div><small>每秒 +{number(stats.qiRateMicro / 1e6)} 气</small>
        <small>还差 {number(stats.gapQi)} 气</small></div>
    </div>
    <Button action="train" main onClick={() => send('吐纳')}>
      <Cloud size={20}/>吐纳至{stop}{g.r > 0 ? '关前' : '可通'}<ArrowRight size={19}/>
    </Button>
    <small className="g11-center">演练推进 {duration(breathDuration(g))} · 不燃灵石</small>
  </>
}

export function Points({ self: { growth: g }, send }: Submit) {
  return <>
    <h2>气入小周天</h2>
    <p>任择一脉起手，每穴用 15 气。三脉尽通，百会自合。</p>
    <div className="g11-nodes">
      {['趋气', '趋剑', '趋识'].map((path, branch) => <div key={path}>
        <span>{path}</span>
        {SMALL_CIRCUIT.slice(2 * branch, 2 * branch + 2).map((name, i) => {
          const open = g.opened.includes(name)
          const locked = MERIDIANS[name].parents.some(parent => !g.opened.includes(parent))
          return <div key={name}>{i === 1 && <ChevronRight size={16}/>}
            <Button action="node" data-node={name} disabled={open || locked}
              data-lit={open} onClick={() => send('冲穴:' + name)}
              aria-label={name + (open ? '已通' : locked ? '须先通' + MERIDIANS[name].parents.join('、') : '，用十五气贯通')}>
              {open ? <Check size={16}/> : <Circle size={12}/>}{name}
            </Button></div>
        })}
      </div>)}
    </div>
    <small className="g11-center">已通 {openedCount(g)} / 6　·　可用 {number(g.qi)} 气</small>
  </>
}

export function Storm({ self, send, ward, changeWard }: Submit & { ward: Ward; changeWard: (w: Ward) => void }) {
  const thunder = readStorm(self, ward)
  const last = thunder.hits.at(-1)!
  return <>
    <h2>筑基，九雷将至</h2>
    <p>试算末击。道基 100，九雷合计 {thunder.total}。入关需 {REALMS[self.growth.r].mindGate} 识，并非全扣。</p>
    <div className="g11-line" role="group" aria-label="试算第九击护持">
      {(Object.keys(wards) as Ward[]).map(key => <Button key={key} action="ward" data-ward={key}
        aria-pressed={ward === key} onClick={() => changeWard(key)}>
        {ward === key && <Check size={16}/>}{wards[key]}
      </Button>)}
    </div>
    <div data-thunder="" data-remaining={thunder.remaining} data-total={thunder.total}
      data-spent={thunder.mindSpent} className="g11-bolts" aria-live="polite">
      <div className="g11-strikes">
        {thunder.hits.map(hit => <div key={hit.hit} data-guarded={!!hit.blocked}>
          <i style={{ height: hit.power * 2.2 }}/><span>{hit.power}</span>
        </div>)}
      </div>
      <p>{ward === 'amulet' ? '山月玉护住末击，真器仍在。'
        : ward === 'mind' ? '用 ' + thunder.mindSpent + ' 识护去 ' + last.blocked + '。' : '只以身受，不动器与识。'}</p>
      <div><span>末击　{last.before} → <b>{last.remaining}</b></span><strong>道基余 {thunder.remaining}</strong></div>
    </div>
    <Button action="cross" main onClick={() => send('筑基:' + ward)}>以{wards[ward]}渡九雷 <ArrowRight size={18}/></Button>
  </>
}

export function Mirror({ self, send, pick, picking }: Submit & { pick: (value: boolean) => void; picking: boolean }) {
  const first = self.growth.r === 3
  const { mirror, thunder } = readMirror(self)
  if (!mirror || !thunder) throw Error('缺少关前投影')
  if (picking) return <>
    <h2>一炉，择一相</h2>
    <p>{mirror.detail} 自守九雷，道基将余 {thunder.remaining}。</p>
    <small>只列此身有据的丹相。选定即渡雷，此生不改。</small>
    <div className="g11-choice">
      {aspectCandidates(self.gates).map(aspect => <Button key={aspect} action="aspect" data-aspect={aspect}
        onClick={() => send('凝丹:' + aspect)}>
        <span><b>{aspect}</b><small>{ASPECTS[aspect].trigger}</small></span>
        <span>{ASPECTS[aspect].effect}</span><ChevronRight size={18}/>
      </Button>)}
    </div>
    <Button action="rethink" onClick={() => pick(false)}>重看镜案</Button>
  </>
  return <>
    <h2>{first ? '问心 · 一脉断流' : '问心 · 一念两用'}</h2>
    <p>{first ? '前、中、后三段各需两缕。每段至多沿原路留一缕，后气不能倒流。'
      : '两路各需四份。前路只能接前、中两段，后路只能接中、末两段。'}</p>
    <div className="g11-supply">{mirror.supply.map((n, i) =>
      <span key={i}>{['前', '中', '后'][i]}段 <b>{n}</b></span>)}</div>
    <Button action="mirror-fail" onClick={() => send('试镜')}>
      {first ? '来气即用，不作保留' : '中段再留两份给前路'}
    </Button>
    <Button action="mirror-pass" main onClick={() => first ? pick(true) : send('分用')}>
      {first ? '从前段留一缕给中段' : '前路先取四，后路取三与一'} <ChevronRight size={19}/>
    </Button>
    <small className="g11-center">{first ? '过镜后再选丹相' : '过镜即自守九雷，预计道基余 ' + thunder.remaining}</small>
  </>
}

export function FatePanel({ self, send, adjust }: Submit & { adjust: () => void }) {
  const fate = self.fate!
  const road = self.road!
  return <>
    <h2>新身，三席天命</h2>
    <small>{road.status === 'await-fate' ? '等你定命后再行。' : '旧路已启，选择前不借任何命格之力。'} 点选一席即定。</small>
    <div className="g11-choice g11-seats">
      {fate.seats.map(({ kind, reason, fate: name }, i) => <Button action="fate" data-seat={i} key={kind}
        onClick={() => send('择命:' + name)}>
        <span><b>{name}</b><small>{kind} · {reason}</small></span>
        <span>{fateEffects(name).description}</span><ChevronRight size={18}/>
      </Button>)}
    </div>
    <div className="g11-line">
      <Button action="adjust" onClick={adjust}>重推或指定</Button>
      {road.status === 'running' && <Button action="restore-step" onClick={() => send('再行四分')}>先修四分</Button>}
    </div>
  </>
}

export function RoadPanel({ self, send, history }: Submit & { history: () => void }) {
  const road = self.road!
  const done = phaseOf(self) === 'restored'
  const fate = self.fate?.chosen
  return <>
    <h2>{done ? '再见元婴' : '沿旧路，回元婴'}</h2>
    <p>{done ? '纯自身复境用时 ' + duration(road.recoveredAtMs!) + '。止于元婴初期，未越过上世所证。'
      : '当前熟路 ' + number(familiarPercent(self.growth.r, road.k) / 100) + ' 倍，只走已经证过的路。受护神识只在过关时可用。'}</p>
    <div className="g11-reading">
      {fate && <p><Moon size={17}/>{fate} · {fateEffects(fate).description}</p>}
      <p><Sprout size={17}/>投入本段 {number(road.investedQi)} 气，护识 {number(road.protectedMind)}</p>
      <p><Droplets size={17}/>{road.steps.length} 步旧证 · {road.aspect}相 · 不燃石</p>
    </div>
    {done ? <Button action="review" main onClick={history}>翻阅两世行迹 <ChevronRight size={18}/></Button>
      : road.status === 'running' ? <>
        <Button action="restore-step" onClick={() => send('再行四分')}>再走四分</Button>
        <Button action="restore" main onClick={() => send('复境')}>修至止境 <ArrowRight size={18}/></Button>
      </> : <p>{road.reason}</p>}
  </>
}

export function Crossing({ growth, open }: { growth: Growth; open: () => void }) {
  return <>
    <h2>镜前，留与去</h2>
    <p>一念分用，元婴已成。可留下此身，也可封卷重来。先去镜里看看，尚不必决定。</p>
    <div className="g11-reading">
      <p><Flame size={17}/>已走 {duration(growth.elapsedMs)}</p>
      <p><Moon size={17}/>山月玉与 {growthView(growth).stoneCount} 灵石，去向由你定。</p>
    </div>
    <Button main action="preview" onClick={open}>照因果镜 <ArrowRight size={18}/></Button>
    <small className="g11-center">预览不移物、不抽签、不结道果</small>
  </>
}

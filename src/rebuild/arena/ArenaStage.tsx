import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import {
  ChevronDown, CircleHelp, Crosshair, Download, Eye, Feather, Hand, Pause, Play, RotateCcw,
  ScrollText, Shield, Sparkles, StepBack, Swords, Volume2, VolumeX, Wind, X,
} from 'lucide-react'
import { BATTLE_MOVES } from '../../game/tower/battle-model'
import { TOWER_DOMAINS } from '../../game/content/atlas'
import type { ArenaArt, ArenaConfig, ArenaForm, ArenaHit, ArenaPacket, HoldUntil } from './engine'
import { bindStage } from './controls'
import { ArenaSession, FORMS, START, type StageBattle, type StageView } from './session'
import './stage.css'

export type ArenaStageProps = {
  /** Mount with the challenge ID as key. Real battles require the current
   * character's effective values; only trials can pick another floor or kit. */
  initial?: ArenaConfig
  mode?: StageBattle
  encounter?: 'tower' | 'frost'
  player?: string
  realm?: string
  /** A local opt-in to the quieter scene; never overrides a system request. */
  still?: boolean
  /** Called once after a real battle, never for an export or a review. */
  onFinish?: (packet: ArenaPacket) => void
  onExit?: () => void
  /** The application owns verification, errors and the actual receipt. */
  receipt?: string
}

const time = (tick: number) => (tick / 120).toFixed(1)
const short = (n: number) => n >= 10000 ? +(n / 10000).toFixed(2) + '万'
  : n > 0 && n < .01 ? '<0.01' : String(+n.toFixed(2))
const powers = { 御剑: '四剑借锋', 斩岳: '聚敌重劈', 引雷: '双点导雷', 千蛊: '移雾四蚀', 周天: '移心双束' }
const story = { win: '破阵', lose: '惜败', timeout: '时尽', running: '交锋' }

function Brand({ title, real }: { title: string; real: boolean }) {
  return <div className="ar-brand">
    <svg viewBox="0 0 46 48" aria-hidden="true">
      <circle cx="23" cy="24" r="20" stroke="currentColor" fill="none" strokeWidth=".9" strokeDasharray="80 16 29" />
      <path fill="currentColor" d="M23 0L24 9Q27 13 33 13L30 15H16L13 13Q19 13 22 9Z M17 16H29V18Q33 21 38 21L34 23H12L8 21Q13 21 17 18Z M15 24H31V27Q35 30 43 29L39 32H7L3 29Q10 30 15 27Z M13 33H33L35 40H27V36H19V40H11Z" />
    </svg>
    <h1>{title}</h1><span>{real ? '真战' : '试锋'}</span>
  </div>
}

function Health({ v, player }: { v: StageView; player: string }) {
  const p = v.player
  const foe = v.floor.boss === '群' ? v.floor.formation + ' · ' + v.living : v.floor.foes
  return <div className="ar-health">
    <div>
      <div><strong title={player}>{player}</strong><span>{short(p.hp)}{p.shield ? ' + ' + short(p.shield) : ''}</span></div>
      <meter aria-label={player + '气血'} min={0} max={p.maxHp} value={p.hp} />
    </div>
    <div className="ar-time">{time(v.tick)}<small> 秒</small></div>
    <div>
      <div><span>{short(v.hp)}</span><strong title={foe}>{foe}</strong></div>
      <meter aria-label="敌方总气血" min={0} max={v.floor.hp4 / 10000} value={v.hp} />
    </div>
  </div>
}

function Tell({ v, real }: { v: StageView; real: boolean }) {
  const { forecast, danger, floor, next, tick } = v
  const signal = forecast.next && ' · ' + Math.ceil(forecast.inTicks / 12) + ' 拍后' + forecast.next
  const ahead = floor.boss === '群' ? floor.arrival + ' · ' + floor.roles :
    floor.peakHint ? '峰影 · ' + floor.peakHint : '定 ' + v.poise
  const phase = (floor.boss === '群' ? '纹' : '势') + ' · ' + forecast.now + signal
  const cue = danger
    ? (danger.white ? '白尖可反' : ({ cone: '前挡', line: '直线', circle: '落圈' })[danger.shape] + '将至') +
      ' · ' + Math.ceil((danger.end - tick) / 12) + ' 拍'
    : v.openUntil ? '空门 · ' + time(v.openUntil - tick) + ' 秒' : ahead
  return <div className="ar-cue">
    <span>{v.status === 'running' ? next.name + ' · ' + next.kind + ' ' + time(next.at - tick) + 's'
      : (real ? '实战' : '仿影') + ' · ' + story[v.status]}</span>
    <span className={danger ? 'ar-danger' : ''}>{cue}</span>
    <span>{forecast.now !== '常' || signal ? phase : floor.label + ' · ' + floor.floor + '层'}</span>
  </div>
}

function RealKit({ v, realm, receipt }: { v: StageView; realm?: string; receipt?: string }) {
  const cfg = v.config
  const form = cfg.form === '周天' ? '星轨' : cfg.form
  const move = BATTLE_MOVES[form][cfg.stance]
  const numbers = [['攻', cfg.attack], ['体', cfg.body], ['法', cfg.magicPower], ['速', cfg.frequency + '%']] as const
  return <section className="ar-gear ar-kit" aria-label="此身战备">
    <div className="ar-section">
      <h2>{v.floor.label} · {cfg.floor} 层</h2>
      <span>{realm}</span>
    </div>
    <strong>{form} · {cfg.stance} · {move.name}</strong>
    <dl>{numbers.map(([k, n]) => <div key={k}><dt>{k}</dt><dd>{n}</dd></div>)}</dl>
    {(receipt || v.state === 'ended') && <p data-value="arena-receipt" role="status">
      {receipt || '正在核验录像，尚未入账'}
    </p>}
    {!receipt && v.state !== 'ended' && <div className="ar-notes">
      <p>{move.parts.map(([beat, kind]) => kind + ' ' + beat + '拍').join('　')}</p>
      <span>此身战备已定。中途离场不记战果。</span>
    </div>}
  </section>
}

function Select({ title, action, value, options, change, disabled }: {
  title: string; action: string; value: string; disabled: boolean
  options: [string, string][]; change: (value: string) => void
}) {
  return <label className="ar-choice">
    <span>{title}</span>
    <select aria-label={title} data-action={action} value={value} disabled={disabled}
      onChange={e => change(e.currentTarget.value)}>
      {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
    <ChevronDown aria-hidden="true" size={15} />
  </label>
}

function Gear({ v, reset, embedded }: {
  v: StageView; reset: (patch?: Partial<ArenaConfig>) => void; embedded: boolean
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const { config: cfg, floor, reviewing } = v
  const moves = BATTLE_MOVES[cfg.form === '周天' ? '星轨' : cfg.form]
  return <div className="ar-gear">
    <div className="ar-section"><h2>试锋设阵</h2><span>换式或换层将重开</span></div>
    <div className="ar-grid">
      <Select title="塔域" action="domain" value={String(floor.domain)} disabled={reviewing}
        options={TOWER_DOMAINS.map(d => [String(d.id), d.label])}
        change={key => { setDraft(null); reset({ floor: TOWER_DOMAINS[Number(key) - 1].start }) }} />
      <label className="ar-choice ar-level"><span>塔层</span>
        <input type="number" data-action="floor" min={1} max={1000} step={1} inputMode="numeric"
          disabled={reviewing} aria-label="塔层 1 至 1000" value={draft ?? String(cfg.floor)}
          onFocus={e => e.currentTarget.select()} onChange={e => setDraft(e.currentTarget.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onBlur={e => {
            const n = e.currentTarget.valueAsNumber
            if (Number.isInteger(n) && n > 0 && n <= 1000 && n !== cfg.floor) reset({ floor: n })
            setDraft(null)
          }} />
        <i>层</i>
      </label>
      <Select title="兵形" action="form" value={cfg.form} disabled={reviewing}
        options={FORMS.map(f => [f, embedded && f === '周天' ? '星轨' : f])}
        change={form => reset({ form: form as ArenaForm })} />
      <Select title="招式" action="stance" value={cfg.stance} disabled={reviewing}
        options={[['甲', '甲·' + moves.甲.name], ['乙', '乙·' + moves.乙.name]]}
        change={stance => reset({ stance: stance as '甲' | '乙' })} />
    </div>
    <div className="ar-notes">
      <p>{moves[cfg.stance].parts.map(([beat, kind]) => kind + ' ' + beat + '拍').join('　')}</p>
      <span>{floor.zone} · {floor.formation}　{TOWER_DOMAINS[floor.domain - 1].cue}</span>
    </div>
  </div>
}

function Skills({ v, stick, use }: {
  v: StageView; stick: RefObject<HTMLButtonElement | null>
  use: (kind: 'dash' | 'guard' | 'q' | 'art') => void
}) {
  const p = v.player
  const choices = [
    ['dash', '极闪', 'Shift', Wind, '朝行步方向闪避'],
    ['guard', '化解', 'E', Shield, '挡下一次白尖'],
    ['q', '战技', 'Q', Swords, powers[v.config.form]],
    ['art', '神通', 'R', Sparkles, v.art === 'attack' ? '满蓄出击' : '护身四秒'],
  ] as const
  const locked = !v.playing || v.reviewing
  return <div className="ar-skills">
    <button className="ar-stick" ref={stick} data-action="stick" aria-label="拖动摇杆移步，也可按方向键" aria-disabled={locked}>
      <span><Crosshair aria-hidden="true" size={25} /></span>
    </button>
    {choices.map(([kind, name, key, Icon, detail]) => {
      const unlearned = kind === 'q' && v.config.tactics === false
      const cd = p.ready[kind] - v.tick
      const wait = unlearned ? '未习' : cd > 0 ? (Math.ceil(cd / 12) / 10).toFixed(1) + 's'
        : kind === 'art' && p.charge < 100 ? Math.floor(p.charge) + '%' : ''
      const note = unlearned ? '筑基后可习' : detail
      return <button key={kind} type="button" className={wait ? 'ar-charging' : ''}
        data-action={kind} title={name + ' · ' + note + ' · ' + key} disabled={locked || unlearned}
        aria-label={name + '，' + note + (wait ? '，' + wait : '')} onClick={() => use(kind)}>
        <span className="ar-sigil">{wait || <Icon size={22} aria-hidden="true" />}</span>
        <span>{name}<kbd>{key}</kbd></span>
      </button>
    })}
  </div>
}

function Records({ hits }: { hits: ArenaHit[] }) {
  return <ol className="ar-records">
    {hits.map((hit, n) => <li key={hit.tick + ':' + n} className={hit.source ? 'ar-loss' : ''}>
      <time>{time(hit.tick)}s</time><span>{hit.description}</span>
    </li>)}
  </ol>
}

function save(session: ArenaSession) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(session.packet())], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '锁妖塔-' + session.board.config.floor + '层-' + session.board.tick + '刻.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ArenaStage({ initial = START, mode = 'trial', encounter = 'tower', player = '沈砚', still = false,
  realm, receipt, onExit, onFinish }: ArenaStageProps) {
  const [session] = useState(() => {
    if (mode === 'real' && !onFinish) throw new TypeError('实战必须有录像核验入口')
    return new ArenaSession(initial, mode)
  })
  const real = session.battle === 'real'
  const title = encounter === 'frost' ? '寒潭' : '锁妖塔'
  const embedded = !!onExit
  const [v, setView] = useState(() => session.snapshot())
  const [audio, setAudio] = useState(false)
  const [full, setFull] = useState(false)
  const host = useRef<HTMLElement>(null)
  const field = useRef<HTMLCanvasElement>(null)
  const stick = useRef<HTMLButtonElement>(null)
  const help = useRef<HTMLDialogElement>(null)
  const link = useRef<ReturnType<typeof bindStage> | null>(null)
  useLayoutEffect(() => {
    const binding = bindStage(session, host.current!, field.current!, stick.current!, setView)
    link.current = binding
    if (embedded) host.current?.querySelector<HTMLButtonElement>('[data-action="play"]')?.focus({ preventScroll: true })
    return () => { binding.dispose(); link.current = null }
  }, [session, embedded])

  useLayoutEffect(() => { link.current?.setStill(still) }, [still, embedded])

  useLayoutEffect(() => {
    if (v.state !== 'ended' || !onFinish) return
    const packet = session.takeFinish()
    if (packet) onFinish(packet)
  }, [v.state, session, onFinish])

  useLayoutEffect(() => {
    if (v.state === 'ended' && real && embedded && !help.current?.open) {
      host.current?.querySelector<HTMLButtonElement>('[data-action="return"]')?.focus({ preventScroll: true })
    }
  }, [v.state, real, embedded])

  function reset(patch?: Partial<ArenaConfig>) {
    link.current?.release()
    session.reset(patch)
    link.current?.sync(true)
  }
  function order(input: Parameters<ArenaSession['input']>[0]) {
    session.input(input)
    link.current?.sync()
  }
  function show(details: boolean) {
    link.current?.pause()
    setFull(details)
    help.current?.showModal()
  }
  function exit() {
    link.current?.pause()
    onExit?.()
  }
  const locked = v.reviewing || v.state === 'ended'
  const finished = real && v.state === 'ended'
  const play = v.playing ? '暂停' : v.state === 'ended' ? '再战' : v.tick ? '继续' : '开战'
  return <section ref={host} className="ar-stage" aria-label={title + (real ? '实战' : '试锋')} data-arena=""
    data-local-scroll="" data-battle={session.battle} data-encounter={encounter} data-status={v.status}
    onClick={e => e.stopPropagation()}
    onKeyDown={e => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      if (help.current?.open) return
      e.preventDefault()
      if (e.repeat) return
      if (session.playing) link.current?.pause()
      else if (onExit) exit()
    }}
    data-mode={v.mode} data-state={v.state} data-tick={v.tick} data-stance={v.config.stance}
    data-form={v.config.form} data-floor={v.config.floor}>
    <div className="ar-shell">
      <header className="ar-head">
        <Brand title={title} real={real} />
        <span className="ar-status">{real ? '真战入账 · 先验录像' : '仿影试锋 · 不计真赏'}</span>
        <div className="ar-tools">
          {!real && <button data-action="speed" aria-label="切换半速" aria-pressed={v.rate !== 1}
            onClick={() => { session.rate = v.rate === 1 ? .5 : 1; link.current?.sync() }}>{v.rate}×</button>}
          <button data-action="sound" aria-label="音效" aria-pressed={audio}
            onClick={() => setAudio(link.current?.sound() ?? false)}>{audio ? <Volume2 /> : <VolumeX />}</button>
          <button data-action="help" aria-label="查看操作说明" onClick={() => show(false)}><CircleHelp /></button>
          {onExit && <button data-action="exit" aria-label="离开战场" title="离开战场" onClick={exit}><X /></button>}
        </div>
      </header>
      {real ? <RealKit v={v} realm={realm} receipt={v.reviewing ? undefined : receipt} />
        : <Gear v={v} reset={reset} embedded={embedded} />}
      <div className="ar-scene">
        <Health v={v} player={player} />
        <div className="ar-water">
          <canvas ref={field} data-action="field" tabIndex={0} width="800" height="480"
            aria-label={v.floor.zone + '，' + v.floor.foes + '。点地移步，右键指向，方向键操控。'}>
            请使用支持 Canvas 2D 的浏览器。
          </canvas>
          <span className="ar-calligraphy">{v.floor.zone}<i>{v.floor.floor} 层</i></span>
          {(!v.playing || v.reviewing) && <span className="ar-seal" role="status">
            {v.reviewing ? v.playing ? '重演中' : '重演暂停' : v.state === 'ended' ? story[v.status] : v.tick ? '已暂停' : '待战'}
          </span>}
        </div>
        <Tell v={v} real={real} />
      </div>
      <div className="ar-choices">
        <div className="ar-section"><h2>神通</h2><span>蓄力 {Math.floor(v.player.charge)} / 100</span></div>
        <div className="ar-grid">
          <Select title="神通" action="artMode" value={v.art} disabled={locked}
            options={[['attack', '攻 · 震敌'], ['shield', '护 · 守身']]}
            change={art => order({ type: 'artMode', art: art as ArenaArt })} />
          <Select title="留一招" action="hold" value={v.hold} disabled={locked}
            options={[['none', '满即放'], ['manual', '留给我'], ['ice', '等冰散'], ['open', '等空门']]}
            change={until => order({ type: 'hold', until: until as HoldUntil })} />
        </div>
      </div>
      <Skills v={v} stick={stick} use={type => order({ type })} />
      <div className="ar-run">
        {!real && <button data-action="restart" aria-label="重置本场" onClick={() => reset()}><RotateCcw size={18} /><span>重置</span></button>}
        <button data-action="mode" aria-label={v.mode === 'auto' ? '切换亲控' : '交给神识'}
          disabled={locked} onClick={() => { link.current?.release(); order({ type: 'mode', mode: v.mode === 'auto' ? 'manual' : 'auto' }) }}>
          {v.mode === 'auto' ? <><Eye size={20} />神识托管</> : <><Hand size={19} />亲控中</>}
        </button>
        {finished ? <button data-action="return" className="ar-play" onClick={exit} disabled={!onExit}>
          {onExit ? '收招离场' : '战局已终'}
        </button> : <button data-action="play" className="ar-play" onClick={() => link.current?.toggle()}>
          {v.playing ? <Pause size={17} /> : <Play size={17} />}{play}
        </button>}
      </div>
      <div className="ar-book">
        <div className="ar-section">
          <button data-action="log" title="暂停并查看完整逐击战报" onClick={() => show(true)}>
            <ScrollText size={17} />战报 <span>{v.hits}</span>
          </button>
          <button data-action="replay" disabled={!v.tick || v.reviewing || (real && !finished)} onClick={() => {
            link.current?.release(); session.replay(); link.current?.sync(true)
          }}><StepBack size={16} />回放</button>
          <button data-action="export" disabled={v.reviewing} onClick={() => save(session)}><Download size={16} />导出</button>
        </div>
        {v.hits ? <div data-local-scroll="" className="ar-lines"><Records hits={v.latest} /></div> :
          <div className="ar-intro"><Feather size={19} />
            <p>{TOWER_DOMAINS[v.floor.domain - 1].question}？</p>
            <span>开战后点地接管，点「战报」查每一击。</span>
          </div>}
      </div>
    </div>
    <dialog className="ar-leaf" ref={help} aria-label={full ? '逐击战报' : real ? '实战指引' : '试锋指引'}
      onClick={e => { if (e.target === e.currentTarget) help.current?.close() }}>
      <div>
        <header><h2>{full ? '逐击战报' : real ? '实战指引' : '试锋指引'}</h2>
          <button data-action="close" aria-label="合卷" onClick={() => help.current?.close()}><X /></button>
        </header>
        <div className="ar-body" data-local-scroll="">
          {full ? <>
            <p>{v.floor.zone} · {v.floor.floor} 层 · {v.config.form} {v.next.name} · 第 {v.tick} 刻</p>
            {v.hits ? <Records hits={session.board.log} /> : <p>尚未交锋。</p>}
          </> : <>
            {real ? <p>此身实战，开战后不可换装。未分胜负离场不记战果。终局后核验录像，以入账回执为准；重演不会再领奖。</p>
              : <p>千层仿影，不读存档，不领奖励。双方以本层势压定标，换层、换兵形或换势会重开。离开前可导出本场输入与逐击战报。</p>}
            <h3>接手这一式</h3>
            <p>神识代走、代放。点地、拖动摇杆或按 WASD / 方向键可接管。右键或 Alt 点地只指向下段。点「亲控中」交还神识，不重置气血与冷却。</p>
            <p>按 Shift 沿行步方向闪避，E 化解白尖，{v.config.tactics === false ? '筑基后可习 Q 战技' : 'Q 使出' + powers[v.config.form]}，R 释放已蓄满的神通。留招只留神通；冰散或空门会依约触发，其他情况亲控自行释放。</p>
            <h3>看地面，听下一拍</h3>
            <p>虚线与叹号标出将落的敌招，数字为余拍，每拍 0.1 秒。白尖「反」可化解；定环开裂是空门。足印为准，青光为去剑、金光为回剑。</p>
            <p>Esc 暂停，画面聚焦时空格继续。{real ? '战后可回看。' : '可用半速查招。'}回放从开局按输入逐刻重演，到录止处停下；播放时不能改招。</p>
          </>}
        </div>
      </div>
    </dialog>
  </section>
}

import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { ReactNode, RefObject } from 'react'
import { Pause } from 'lucide-react'
import { inkSynth } from '../../audio/inkSynth'
import { useInkScene } from '../../audio/useInkScene'
import { advanceChainStage, createArena, inkResult, queueInput, stepArena, type ArenaInput, type ArenaState } from '../../engine/towerInk'
import { toGrandStageRef } from '../../data/grandTowerContract'
import type { InkResult, InkSetup } from '../../engine/towerFusion'
import { getPowerMode, PaintCadence, subscribePower } from '../../utils/powerProfile'
import { formatNumber } from '../../utils/format'
import { InkDialog } from '../modals/InkDialog'
import { guardianPortraitAsset, propSpriteAsset } from '../../data/towerEcology'
import { press } from '../towerControls/ControlDeck'
import { ArenaClock } from './clock'
import { DuelControls } from './DuelControls'
import { bindHands } from './hands'
import { InkMotion, type HealthWake } from './motion'
import { createPainter } from './paint'
import { callout, readout, reflect } from './readout'
import { BattleScore } from './score'
import { ExamScore } from './examScore'
import { ExamTrace, traceEnabled } from './examTrace'
import { defeatReading, encounterId, listenToBattle, type DefeatReading } from './battleReport'
import { ExamRail, type ExamRailHandle } from './ExamRail'
import { examFrame, respond, type ExamKey } from './examView'
import './duel.css'

export interface GrandChainHandlers {
  sessionId: number
  onStageWin: (battle: ArenaState) => InkSetup | null
  onChainEnd: (reason: 'voluntary' | 'domain_clear' | 'defeat', battle: ArenaState, defeat?: DefeatReading) => void
  unlockedPoolStones?: number
  lockedPoolStones?: number
}

interface InkDuelProps {
  setup: InkSetup
  muted?: boolean
  practiceID?: string
  saveEpoch?: number
  onTrace?: (snapshot: ReturnType<ExamTrace['snapshot']>) => void
  onStart: () => boolean
  onFinish: (result: InkResult, mode: { auto: boolean; hold: boolean }) => void
  onLeave: () => void
  suspended: boolean
  stopped?: boolean
  initialHold?: boolean
  visualRank?: number
  shakeEnabled?: boolean
  blitz?: boolean
  grandChain?: GrandChainHandlers
  children?: ReactNode
}

function Vitality({ name, hp, max, shield, blueShield, blueShieldMax, enemy, meter, children }: {
  name: string; hp: number; max: number; shield?: number; blueShield?: number; blueShieldMax?: number; enemy?: boolean
  meter: RefObject<HTMLDivElement | null>; children?: ReactNode
}) {
  return <div className="ti-vital" data-enemy={!!enemy}>
    <div><strong>{name}</strong><span>{formatNumber(Math.ceil(hp))}<small> / {formatNumber(max)}</small>
      {blueShieldMax ? <em className="ti-blue-num">盾 {formatNumber(blueShield ?? 0)}</em> : null}
      {shield ? <em>护 {formatNumber(shield)}</em> : null}</span></div>
    <div ref={meter} className="ti-line" role="meter" aria-label={name + '气血'} aria-valuemin={0}
      aria-valuemax={max} aria-valuenow={Math.min(max, Math.ceil(hp))}>
      <b aria-hidden="true" />
      <i aria-hidden="true" style={{ transform: 'scaleX(' + Math.max(0, Math.min(1, hp / max)) + ')' }} />
    </div>
    {blueShieldMax ? (
      <div className="ti-blue-bar" aria-label="护体真元蓝盾">
        <i style={{ transform: 'scaleX(' + Math.max(0, Math.min(1, (blueShield ?? 0) / blueShieldMax)) + ')' }} />
      </div>
    ) : null}
    {children}
  </div>
}

function SwordBreath({ momentum, streak }: Pick<ReturnType<typeof readout>, 'momentum' | 'streak'>) {
  const title = momentum === 100 ? '势满' : '剑势'
  return <span className="ti-verse" data-full={momentum === 100}>
    <span>{streak > 1 ? streak + ' 连斩' : title}</span>
    <span className="ti-inkmark" role="meter" aria-label="剑势" aria-valuenow={momentum}
      aria-valuemin={0} aria-valuemax={100}>
      <i style={{ transform: 'scaleX(' + momentum / 100 + ')' }} />
    </span>
  </span>
}

// Only the pale edge animates at the paint rate. The true edge, numerals
// and accessible reading must always be committed together, even on a hit.
function trail(el: HTMLDivElement, hp: HealthWake) {
  const fraction = String(hp.trail)
  if (el.style.getPropertyValue('--ti-trail') !== fraction) el.style.setProperty('--ti-trail', fraction)
}

export function InkDuel(props: InkDuelProps) {
  const { setup, stopped = false } = props
  useInkScene('battle')
  const callbacks = useRef(props)
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const painter = useRef<ReturnType<typeof createPainter> | null>(null)
  const stick = useRef<HTMLButtonElement>(null)
  const pauseButton = useRef<HTMLButtonElement>(null)
  const pause = useRef<() => void>(() => {})
  const self = useRef<HTMLDivElement>(null)
  const enemy = useRef<HTMLDivElement>(null)
  const command = useRef<(input: ArenaInput) => void>(() => {})
  const [hud, show] = useState(() => readout(createArena(setup)))
  const [liveSetup, setLiveSetup] = useState(setup)
  const [chainUi, setChainUi] = useState<{
    stamp: string | null
    momentumStacks: number
    atkSpdPct: number
    demonTier: string | undefined
    intruderName: string | null
    burstKey: number
  }>({ stamp: null, momentumStacks: 0, atkSpdPct: 0, demonTier: undefined, intruderName: null, burstKey: 0 })
  const withdrawRef = useRef<() => void>(() => {})
  const [paused, setPaused] = useState(false)
  const rail = useRef<ExamRailHandle>(null)
  const answer = useRef<(key: ExamKey, device: string) => void>(() => {})
  const rest = useRef(false)
  const wake = useRef<() => void>(() => {})
  useLayoutEffect(() => { callbacks.current = props; rest.current = paused })

  const activeSetup = props.grandChain ? liveSetup : setup
  const chainKey = props.grandChain ? props.grandChain.sessionId : setup

  // One paper for the entire ascent. A fresh setup replaces only the fight,
  // its input tape and clock; never key or remount the canvas between waves.
  useLayoutEffect(() => {
    const stage = host.current!, field = canvas.current!, thumb = stick.current!
    const brush = painter.current ??= createPainter(field)
    const initialSetup = callbacks.current.setup
    setLiveSetup(initialSetup)
    const battle = createArena(initialSetup)
    if (callbacks.current.initialHold) queueInput(battle, { type: 'hold', hold: true })
    const ink = new InkMotion(battle)
    const timer = new ArenaClock()
    const cadence = new PaintCadence()
    const score = new BattleScore()
    const examScore = new ExamScore()
    const practiceID = callbacks.current.practiceID
    const observe = () => {
      const epoch=callbacks.current.saveEpoch
      if (epoch === undefined) return
      return listenToBattle(battle, epoch, practiceID, !practiceID || traceEnabled())
    }
    let evidence = observe()
    const trace = practiceID && evidence && traceEnabled() ? new ExamTrace(battle,evidence.context,evidence.rows) : undefined
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let hasBegun = false, finished = false, blurred = !document.hasFocus(), notify = false
    let frame: number | null = null
    let lastHud = -1, lastCue = '', alpha = 0, lastBurst = 0
    let dialog: MutationObserver | undefined
    setPaused(false)
    show(readout(battle))

    function syncChainOverlay() {
      if (!callbacks.current.grandChain) return
      const activeIntruder = battle.enemies.find((e) => e.hp > 0 && e.intrusion)
      const nextBurst = battle.demonBurstTick && battle.demonBurstTick > lastBurst ? battle.demonBurstTick : lastBurst
      if (nextBurst > lastBurst) {
        lastBurst = nextBurst
        inkSynth.playBreakthrough()
      }
      setChainUi({
        stamp: battle.chainTransition?.stampLabel ?? null,
        momentumStacks: battle.chainMomentum.stacks,
        atkSpdPct: Math.round(battle.chainMomentum.atkSpdBonus * 100),
        demonTier: battle.demonTier,
        intruderName: activeIntruder?.name ?? null,
        burstKey: lastBurst,
      })
    }

    withdrawRef.current = () => {
      if (finished || !callbacks.current.grandChain) return
      finished = true
      freeze()
      hands.release()
      callbacks.current.grandChain.onChainEnd('voluntary', battle)
    }

    function blocked() {
      return finished || callbacks.current.stopped || rest.current || callbacks.current.suspended ||
        document.hidden || blurred || !!document.querySelector('dialog[open]')
    }
    let visible: ExamKey | undefined
    function paint() {
      if (document.hidden) return
      const exam = examFrame(battle, motion.matches || getPowerMode() !== 'rich')
      visible = exam && 'pin' in exam && exam.pin.ready ? exam.pin.context : undefined
      rail.current?.show(exam)
      const used = brush.draw(
        battle,
        motion.matches,
        ink,
        alpha,
        getPowerMode(),
        callbacks.current.visualRank ?? 1,
        callbacks.current.shakeEnabled ?? true, exam,
      )
      const sound = exam && examScore.present(exam, !used || !!callbacks.current.muted || blocked())
      if (trace && exam && used) trace.paint(battle, exam, used, motion.matches, sound)
      trail(self.current!, ink.actors[0].hp)
      trail(enemy.current!, ink.crowd)
      reflect(stage, battle)
    }

    // Include handovers in the tape. Even a cooling guard expresses an
    // intention to take over. A released thumb must not walk after a pause.
    function send(input: ArenaInput) {
      if (blocked() && !(input.type === 'move' && !input.x && !input.y)) return
      if (input.type === 'mode') hands.release()
      if ((input.type === 'guard' || input.type === 'dash') && battle.mode === 'auto') {
        queueInput(battle, { type: 'mode', mode: 'manual' })
      }
      queueInput(battle, input)
    }
    answer.current = (key, device) => {
      if (respond(battle, key, blocked())) trace?.intent(key, battle.tick, device)
    }
    const hands = bindHands(field, thumb, { blocked, send, respond: () => { if (visible) answer.current(visible, 'KeyT') }, pause: halt, getCamera: () => brush.getCamera() })
    command.current = send
    pause.current = halt

    function freeze() {
      if (frame !== null) cancelAnimationFrame(frame)
      frame = null
      hands.release()
      examScore.discard()
      if (!finished) trace?.freeze(document.hidden ? 'hidden' : blurred ? 'blur' : 'pause', battle.tick)
      timer.freeze()
      cadence.reset()
    }

    function schedule(inspectModal = true) {
      if (frame !== null || document.hidden || blurred || finished || callbacks.current.stopped ||
          callbacks.current.suspended || rest.current) return
      if (inspectModal) {
        const modal = document.querySelector('dialog[open]')
        dialog?.disconnect()
        if (modal) {
          // Observe only while an unrelated modal blocks this stage.
          dialog ??= new MutationObserver(() => schedule())
          dialog.observe(modal, { attributes: true, attributeFilter: ['open'] })
          return
        }
      }
      frame = requestAnimationFrame(tick)
    }
    function halt() {
      if (blocked()) return
      // Release the first finger now, before the modal takes focus. A second
      // touch can be real even though it never synthesizes a click.
      rest.current = true
      freeze()
      setPaused(true)
    }
    function blur() { blurred = true; freeze() }
    function focus() { blurred = false; timer.freeze(); schedule() }
    function visibility() {
      freeze()
      if (!document.hidden) {
        resize()
        schedule()
      }
    }
    wake.current = () => { if (blocked()) freeze(); else schedule() }
    function tick(now: number) {
      frame = null
      if (finished) return
      if (blocked()) {
        freeze()
        schedule()
        return
      }
      if (!hasBegun) {
        // StrictMode can run the effect twice before the first real frame.
        if (!callbacks.current.onStart()) {
          finished = true
          callbacks.current.onLeave()
          return
        }
        hasBegun = true
      }
      const sample = timer.sample(now, callbacks.current.blitz ? 1.8 : 1)
      alpha = sample.alpha
      const before = battle.mode, held = battle.hold, lines = battle.log.length
      for (let i = 0; i < sample.ticks && battle.status === 'running'; i++) {
        stepArena(battle)
        ink.observe(battle)
        if (!callbacks.current.muted) score.listen(battle)
        if (battle.exam) examScore.listen(battle, !!callbacks.current.muted)
        trace?.observe(battle)
      }
      notify ||= lines < battle.log.length || before !== battle.mode || held !== battle.hold
      const cue = callout(battle).message
      const changed = lastHud >= 0 && lastCue !== cue
      const terminal = battle.status !== 'running'
      if (changed || sample.draw || terminal) {
        if (terminal || cadence.due(now)) paint()
        // Keep original hit/hand-over HUD cadence independent of ink quality.
        // Joystick samples alone never invalidate the React tree.
        if (changed || terminal || notify || lastHud < 0 || battle.tick - lastHud >= 8) {
          if (changed || terminal || notify) flushSync(() => show(readout(battle)))
          else show(readout(battle))
          syncChainOverlay()
          lastHud = battle.tick
          lastCue = cue
          notify = false
        }
      }
      if (terminal) {
        if (trace) callbacks.current.onTrace?.(trace.snapshot(battle))
        const chain = callbacks.current.grandChain
        if (chain) {
          if (battle.status === 'win') {
            if (battle.setup.enemy.boss) inkSynth.playBreakthrough()
            else inkSynth.playChime(1 + (battle.chainMomentum.stacks % 5))
            const nextSetup = chain.onStageWin(battle)
            if (nextSetup) {
              advanceChainStage(battle, nextSetup)
              evidence = observe()
              setLiveSetup(battle.setup)
              syncChainOverlay()
              show(readout(battle))
              schedule(false)
              return
            }
            finished = true
            hands.release()
            chain.onChainEnd('domain_clear', battle)
            return
          }
          finished = true
          hands.release()
          const reading: DefeatReading = defeatReading(evidence?.rows ?? [], battle.setup.floor, battle.setup, battle.setup.eventSeed!,
            {ticks:battle.tick-battle.stageStartTick,enemyHp:battle.enemies.reduce((n,e)=>n+e.hp,0),
              reason:battle.status==='lose'?'slain':'timeout'}, evidence?.context)
          reading.witness = {
            epoch: callbacks.current.saveEpoch ?? -1,
            fingerprint: battle.setup.fingerprint,
            guardians: battle.setup.starSquad?.members.map(g => g.id) ?? [],
            hp: battle.player.hp,
            intrusion: !!battle.setup.demonIntrusion,
            tape: battle.inputs.filter(row => row.tick > battle.stageStartTick)
              .map(row => ({ tick: row.tick - battle.stageStartTick, input: { ...row.input } })),
          }
          chain.onChainEnd('defeat', battle, reading)
          return
        }
        finished = true
        hands.release()
        if (!callbacks.current.muted && battle.status === 'win') {
          if (battle.setup.enemy.boss) inkSynth.playBreakthrough()
          else inkSynth.playChime(battle.setup.floor % 5)
        }
        callbacks.current.onFinish(inkResult(battle), { auto: battle.mode === 'auto', hold: battle.hold })
        return
      }
      schedule(false)
    }
    function resize() {
      if (document.hidden) return
      brush.resize()
      paint()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(field)
    resize()
    const repaint = () => { cadence.reset(); resize() }
    const unsubscribe = subscribePower(repaint)
    motion.addEventListener('change', repaint)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('blur', blur)
    window.addEventListener('focus', focus)
    schedule()
    return () => {
      finished = true
      withdrawRef.current = () => {}
      if (frame !== null) cancelAnimationFrame(frame)
      wake.current = () => {}
      unsubscribe()
      hands.destroy()
      dialog?.disconnect()
      observer.disconnect()
      motion.removeEventListener('change', repaint)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
    }
  }, [chainKey])
  useLayoutEffect(() => wake.current(), [paused, props.suspended, stopped])

  const stageLabel = activeSetup.grandStage ? toGrandStageRef(activeSetup.floor).label : String(activeSetup.floor)
  const poolDisplay = Math.floor((props.grandChain?.lockedPoolStones ?? 0) + (props.grandChain?.unlockedPoolStones ?? 0))

  return <div ref={host} className="ti-stage ink-enter" data-ink-duel="" data-mode={props.practiceID ? 'practice' : 'tower'}
    data-testid={props.practiceID && 'practice-stage'} data-encounter-mode={props.practiceID && 'practice'}
    data-encounter-id={props.practiceID && encounterId(setup.floor)} data-speed={props.practiceID && '1'} data-paused={paused || props.suspended}
    data-stopped={stopped} data-blitz={props.blitz || undefined} data-floor={activeSetup.floor}
    data-grand-chain={props.grandChain ? 'true' : undefined}
    data-demon-tier={chainUi.demonTier}
    data-enemy={activeSetup.enemy.name} data-max-enemy-hp={activeSetup.enemy.hp} data-form={activeSetup.form} data-stance={activeSetup.stance}>
    <div className="ti-paper" inert={stopped}>
      <canvas ref={canvas} data-ink="canvas" tabIndex={0}
        aria-label={'锁妖塔第' + stageLabel + '关，' + activeSetup.enemy.name + '。左下摇杆移步，鼠标点地、右键择敌。方向键身法，Shift 极闪，E 化解，Q 战技，R 老祖神通。'} />
      <div className="ti-health">
        <Vitality meter={self} name="自身" hp={hud.hp} max={activeSetup.player.hp} shield={hud.shield}
          blueShield={hud.blueShield} blueShieldMax={hud.blueShieldMax}>
          {!stopped && (hud.waves > 1 || hud.momentum > 0) &&
            <SwordBreath momentum={hud.momentum} streak={hud.streak} />}
        </Vitality>
        <button ref={pauseButton} type="button" data-ink="pause" data-testid={props.practiceID && 'practice-pause'} aria-label="暂停斗法" {...press(() => {
          pauseButton.current?.focus({ preventScroll: true })
          pause.current()
        })}>
          <Pause size={18} fill="currentColor" strokeWidth={1.5} />
        </button>
        <Vitality meter={enemy} enemy name={(hud.angry ? '怒 · ' : '') + activeSetup.enemy.name}
          hp={hud.enemyHp} max={activeSetup.enemy.hp}>
          {!stopped && hud.waves > 1 && <span className="ti-tide">妖潮 {hud.wave} / {hud.waves}</span>}
        </Vitality>
      </div>
      {props.grandChain && !stopped && (
        <div className="gt-chain-hud">
          <div className="gt-chain-left">
            <span className="gt-chain-chip">第 {stageLabel} 关</span>
            {chainUi.momentumStacks > 0 && (
              <span className="gt-chain-chip is-jade">战意 ×{chainUi.momentumStacks} · 节拍 +{chainUi.atkSpdPct}%</span>
            )}
            {chainUi.demonTier && chainUi.demonTier !== 'clear' && (
              <span className="gt-chain-chip is-demon">{chainUi.demonTier === 'calamity' ? '魔劫高压' : '心魔躁动'}</span>
            )}
          </div>
          <button type="button" className="gt-withdraw-btn" data-v9="withdraw-chain" onClick={() => withdrawRef.current()}>
            见好就收
            {poolDisplay > 0 && <small>+{formatNumber(poolDisplay)}石</small>}
          </button>
        </div>
      )}
      {chainUi.stamp && <div key={chainUi.stamp} className="gt-stage-stamp">{chainUi.stamp}</div>}
      {chainUi.intruderName && <div className="gt-intrusion-banner">心魔异变 · {chainUi.intruderName} 现世！</div>}
      {chainUi.burstKey > 0 && <div key={chainUi.burstKey} className="gt-demon-burst" aria-hidden="true" />}
      {!stopped && hud.guardians.length > 0 && (
        <div className="ti-squad-bar" aria-label="护道人战阵状态">
          {hud.guardians.map((g) => (
            <span key={g.id} className={`ti-guardian-pill ${!g.alive ? 'is-down' : ''}`} style={{ borderColor: g.color }}>
              <img
                src={g.alive ? guardianPortraitAsset(g.id, g.awakened) : propSpriteAsset('star_lantern')}
                className="ti-gp-avatar"
                alt=""
                aria-hidden="true"
                draggable={false}
              />
              <span className="ti-gp-meta">
                <em>{g.name}{!g.alive ? ' · 灯' : ''}</em>
                <span className="ti-gp-bars">
                  <i className="is-hp" style={{ transform: `scaleX(${Math.max(0, Math.min(1, g.hp / g.maxHp))})` }} />
                  <i className="is-en" style={{ transform: `scaleX(${Math.max(0, Math.min(1, g.energy / 100))})` }} />
                </span>
              </span>
            </span>
          ))}
        </div>
      )}
      {!stopped && hud.beat.message && <div className="ti-cue" data-level={hud.beat.level}>{hud.beat.message}</div>}
      {!stopped && <ExamRail ref={rail} activate={key => answer.current(key, 'button')} />}
      <DuelControls hud={hud} stick={stick} stopped={stopped || paused || props.suspended}
        send={input => command.current(input)} />
    </div>
    {props.children}
    {paused && !stopped && <InkDialog title="暂歇一息" eyebrow={activeSetup.enemy.domain + ' · ' + stageLabel}
      onClose={() => setPaused(false)}>
      <div className="ti-rest" data-testid={props.practiceID && 'exam-paused'}>
        <p>轻推摇杆便可亲控。白尖临身时化解，红弧合拢前极闪。</p>
        <p>战技随兵形而变，神通既能断法，也能荡清妖弹。留住神通，便只等你亲自施放。</p>
        {props.grandChain && <p>退出将停在本关，已过的关不退。{poolDisplay > 0 ? `劫池收回 ${formatNumber(poolDisplay)} 灵石。` : ''}</p>}
        {!props.practiceID && setup.pills.length > 0 && <p>此战所用的{setup.pills.join('、')}，退走也不复还。</p>}
        <div>
          <button type="button" data-ink="leave" className="ink-action" onClick={props.onLeave}>{props.practiceID ? '退出试演' : '退回塔前'}</button>
          <button type="button" data-ink="resume" data-testid={props.practiceID && 'practice-resume'} className="ink-primary" onClick={() => setPaused(false)}>继续斗法</button>
        </div>
      </div>
    </InkDialog>}
  </div>
}

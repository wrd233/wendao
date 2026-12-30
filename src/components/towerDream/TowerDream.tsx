import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { useInkScene } from '../../audio/useInkScene';
import { ControlDeck, Skill } from '../towerControls/ControlDeck';
import { bindSteering } from '../towerControls/stick';
import { arenaView } from '../../engine/combat/arenaView';
import { COMBAT_FORMS, resolveCombatForm } from '../../engine/combat/combatForm';
import { encounterLock, openingBoonCount } from '../../engine/combat/runRules';
import type { Vec2 } from '../../types/combat';
import type { TowerReport } from '../../engine/combat/CombatEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { DreamFan, BoonFace } from './DreamArts';
import { dreamFinds, dreamRun, type DreamVision } from './dreamRun';
import './dream.css';

interface Props { suspended: boolean; onLeave: () => void }

export default function TowerDream(props: Props) {
  const epoch = useGameStore(s => s.saveEpoch);
  return <DreamStage key={epoch} {...props} />;
}

function DreamStage({ suspended, onLeave }: Props) {
  const [snapshot] = useState(() => useGameStore.getState());
  const [form] = useState(() => COMBAT_FORMS[resolveCombatForm(snapshot).id].name);
  const [vision, setVision] = useState<DreamVision & { body?: Vec2 }>();
  const [report, setReport] = useState<TowerReport>();
  const [latest, setLatest] = useState(1);
  const [popup, setPopup] = useState<'book' | 'visit' | null>(null);
  const [away, setAway] = useState(false);
  const host = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef<ReturnType<typeof dreamRun> | null>(null);
  const stick = useRef<HTMLButtonElement>(null);
  const steering = useRef<ReturnType<typeof bindSteering> | null>(null);
  const mouse = useRef<number | null>(null);
  const shaking = useGameStore(s => s.screenShakeEnabled);
  const hud = vision?.hud;
  useInkScene(hud?.running ? 'battle' : null);
  const playing = hud?.running && !hud.pausedForBoon && !popup;
  const offer = hud?.towerEvent;
  const auto = hud?.controlMode === 'auto_pilot';
  const paused = away || suspended || !!popup;

  useLayoutEffect(() => {
    if (!canvas.current) return;
    const game = dreamRun(canvas.current, snapshot, next => {
      // Sample at the HUD cadence, not on every frame or during a later render.
      setVision({ ...next, body: run.current?.engine.playerInView });
    }, setReport);
    run.current = game;
    setLatest(game.latest);
    const blur = () => { game.engine.setSuspended(true); setAway(true); };
    const focus = () => setAway(document.hidden);
    const visibility = () => document.hidden ? blur() : focus();
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
      game.engine.destroy();
      run.current = null;
    };
  }, [snapshot]);
  useLayoutEffect(() => { run.current?.engine.setScreenShakeEnabled(shaking); }, [shaking]);
  useLayoutEffect(() => { run.current?.engine.setSuspended(paused); }, [paused]);

  // Use the engine's own portrait transform. Handing over must not reset the
  // held contact on React's next HUD update or it would take two drags to move.
  const autoPilot = useRef(false);
  useLayoutEffect(() => { autoPilot.current = auto; }, [auto]);
  useLayoutEffect(() => {
    const engine = run.current?.engine, button = stick.current;
    if (!engine || !button || paused || !playing) return;
    const hands = bindSteering(button, {
      blocked: () => !engine.isFighting() || document.hidden || !!document.querySelector('dialog[open]'),
      move(x, y, source) {
        if (x || y) {
          releaseMouse();
          takeControl();
        }
        if (source === 'stick') engine.steerStick(x, y);
        else engine.steerFromView(x, y);
      },
    });
    steering.current = hands;
    return () => {
      hands.destroy();
      releaseMouse();
      steering.current = null;
    };
  }, [playing, paused]);
  const surface = playing ? 'live' : popup ?? (hud?.pausedForBoon
    ? hud.encounter?.id ?? hud.pendingBoonChoices.map(({ id }) => id).join(':')
    : report ? 'end' : 'gate');
  useLayoutEffect(() => {
    if (suspended || away) return;
    run.current?.engine.setCursorTarget(null);
    const next = host.current?.querySelector<HTMLElement>('[data-dream-focus]:not(:disabled)');
    next?.focus({ preventScroll: true });
  }, [surface, suspended, away]);

  function start(wave: number) {
    if (!run.current || paused || hud?.running) return;
    setReport(undefined);
    run.current.start(wave);
  }
  function takeControl() {
    if (autoPilot.current) {
      autoPilot.current = false;
      run.current?.engine.setControlMode('manual_kite');
    }
  }
  function toggleMode() {
    if (paused) return;
    steering.current?.release();
    releaseMouse();
    autoPilot.current = !autoPilot.current;
    run.current?.engine.setControlMode(autoPilot.current ? 'auto_pilot' : 'manual_kite');
    if (playing) canvas.current?.focus({ preventScroll: true });
  }
  function pickEvent(wave: number, n: 0 | 1 | null) {
    if (suspended || away) return;
    run.current?.engine.setSuspended(false);
    run.current?.engine.pickTowerEvent(wave, n);
    setPopup(null);
  }
  function releaseMouse(event?: PointerEvent<HTMLCanvasElement>) {
    const id = mouse.current;
    if (id === null || (event && event.pointerId !== id)) return;
    mouse.current = null;
    if (canvas.current?.hasPointerCapture(id)) canvas.current.releasePointerCapture(id);
    run.current?.engine.setCursorTarget(null);
  }
  function point(event: PointerEvent<HTMLCanvasElement>) {
    if (!playing || paused || !event.isPrimary || event.pointerType === 'touch') return;
    const field = event.currentTarget;
    if (event.type === 'pointerdown') {
      if (event.button !== 0) return;
      steering.current?.release();
      takeControl();
      field.focus({ preventScroll: true });
      mouse.current = event.pointerId;
      field.setPointerCapture(event.pointerId);
    }
    if (mouse.current !== event.pointerId || !(event.buttons & 1)) return;
    const rect = field.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const view = arenaView(rect.height > rect.width);
    run.current?.engine.setCursorTarget(view.unproject((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height));
  }
  function shortcut(event: KeyboardEvent<HTMLElement>) {
    if (suspended || away || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') {
      // The shell's window listener returns to the mountain. Consume the key once, here.
      event.stopPropagation();
      event.preventDefault();
      if (event.repeat) return;
      if (popup) setPopup(null);
      else if (hud?.running) run.current?.engine.stopRun();
      else onLeave();
    } else if (hud?.pausedForBoon && !event.repeat && /^[123]$/.test(event.key)) {
      const option = host.current?.querySelectorAll<HTMLButtonElement>('[data-dream-choice]')[Number(event.key) - 1];
      option?.click();
    } else if (playing && (event.code === 'KeyR' || (event.code === 'Space' && event.target === canvas.current))) {
      event.preventDefault();
      if (!event.repeat) run.current?.engine.castUltimate();
    }
  }

  const leave = <button type="button" data-tower="dream-leave" onClick={onLeave}>返回锁妖塔</button>;
  const close = <button type="button" data-dream-focus className="dream-gold" onClick={() => setPopup(null)}>继续斗法</button>;
  const takeOver = hud?.pausedForBoon ? (hud.encounter ? '自己抉择' : '自己择签') : '亲自走位';
  const hold = <button type="button" onClick={toggleMode}>{auto ? takeOver : '交给神识'}</button>;
  const stop = <button type="button" onClick={() => run.current?.engine.stopRun()}>收招</button>;

  const body = playing ? vision?.body : undefined;
  return <section className="ink-enter" data-tower-dream data-dream-view={surface} ref={host}
    data-control={playing ? auto ? 'auto' : 'manual' : undefined}
    data-player-x={body?.x.toFixed(4)} data-player-y={body?.y.toFixed(4)}
    aria-label="幻境试炼" onKeyDown={shortcut}>
    {playing && hud && <div className="dream-head">
      <span>第 {hud.wave} 层</span>
      <strong>{hud.boss ? `${hud.boss.name} ${hud.boss.health}%${hud.boss.enraged ? ' · 暴走' : ''}` :
        `斩妖 ${hud.kills} · ${hud.activeBoons.at(-1)?.name ?? form}`}</strong>
      <span>气血 {hud.playerHp}/{hud.playerMaxHp}</span>
      {stop}
    </div>}
    <div className="dream-field">
      <canvas ref={canvas} aria-label="幻境斗法，轻推左下摇杆、方向键或按住鼠标走位，按 R 放神通" data-dream-focus={playing || undefined}
        tabIndex={playing ? 0 : -1} aria-hidden={!playing} onPointerDown={point} onPointerMove={point}
        onPointerUp={releaseMouse} onLostPointerCapture={releaseMouse} onPointerCancel={releaseMouse}
        onContextMenu={e => e.preventDefault()} onBlur={() => releaseMouse()} />
      {playing && offer && <button className="dream-event" onClick={() => setPopup('visit')}>奇遇 · {offer.event.name}</button>}
    </div>
    {playing && hud && <ControlDeck dream stick={stick} auto={auto} toggle={toggleMode} stopped={paused}>
      <Skill kind="book" count={hud.activeBoons.length} label="梦签" name={'梦签 ' + hud.activeBoons.length}
        action={() => setPopup('book')} />
      <Skill kind="art" label="神通" name={'老祖神通 ' + hud.ultimateCharge + '%'} hotkey="R Space" icon={Sparkles}
        charge={hud.ultimateCharge} disabled={hud.ultimateCharge < 100} action={() => run.current?.engine.castUltimate()} />
    </ControlDeck>}
    {!playing && <div className="dream-veil" data-local-scroll>
      {!hud?.running && !report && <div className="dream-intro">
        <DreamFan />
        <p className="dream-kicker">三十四神通 · 五形各藏两签</p>
        <h3>一签入梦</h3>
        <p>借{form}入阵，每破妖王再择一签。</p>
        <p>不耗战备丹，不计真塔层数。梦中所得，醒时散尽。</p>
        <div className="dream-actions">
          <button className="dream-gold" data-tower="dream-enter" data-dream-focus onClick={() => start(1)}>摇签入梦</button>
          {latest > 1 && <button onClick={() => start(latest)}>从第 {latest} 层起 · 择 {Math.max(1, openingBoonCount(latest))} 签</button>}
          {leave}
        </div>
      </div>}
      {hud?.pausedForBoon && vision && <div className="dream-draft">
        <p className="dream-kicker">幻境 · 第 {hud.wave} 层{hud.openingPicksLeft > 1 && ` · 尚可择 ${hud.openingPicksLeft} 签`}</p>
        <h3>{hud.encounter?.name ?? '择一神通'}</h3>
        <p>{hud.encounter ? hud.encounter.description : hud.openingPicksLeft ? `${form} · 先借一式，再入阵中` : '旧签仍在，新缘又至。'}</p>
        <div className="dream-slips">
          {hud.encounter ? hud.encounter.choices.map(choice => {
            const lock = encounterLock(choice, vision.profile);
            return <button key={choice.id} data-dream-focus data-dream-choice disabled={!!lock}
              onClick={() => run.current?.engine.pickEncounter(choice.id)}>
              <strong>{choice.name}</strong><span>{choice.description}</span>
              {choice.costStones && <small>需梦中灵石 {choice.costStones} · 现有 {vision.profile.spiritStones}</small>}
              {lock && !choice.costStones && <small>{lock}</small>}
            </button>;
          }) : hud.pendingBoonChoices.map((boon, i) =>
            <button key={boon.id} data-dream-focus data-dream-choice data-dream-boon={boon.id} data-rank={boon.rarity}
              aria-keyshortcuts={String(i + 1)} onClick={() => run.current?.engine.pickBoon(boon.id)}>
              <kbd aria-hidden="true">{i + 1}</kbd>
              <BoonFace boon={boon} next={hud.autoBoonId === boon.id} />
            </button>)}
        </div>
        {hud.autoChoiceTimeLeft !== null && <p role="status">{Math.ceil(hud.autoChoiceTimeLeft)} 息后，神识代择</p>}
        <div className="dream-actions">
          {hud.boonRerollsLeft > 0 && <button data-tower="dream-reroll" onClick={() => run.current?.engine.rerollBoons()}>换签 · 余 {hud.boonRerollsLeft} 次</button>}
          {hold}{stop}
        </div>
      </div>}
      {popup === 'visit' && offer && <div className="dream-draft">
        <p className="dream-kicker">梦中奇遇</p>
        <h3>{offer.event.name}</h3><p>{offer.event.scene}</p>
        <div className="dream-slips">
          {offer.event.choices.map((choice, i) => <button data-dream-focus key={choice.label} onClick={() => pickEvent(offer.wave, i === 0 ? 0 : 1)}>
            <strong>{choice.label}</strong><span>{choice.result}</span>
            {choice.risk && <small>{Math.round(choice.risk.chance * 100)}% 得手，失手损失 {Math.round(choice.risk.hurt * 100)}% 气血</small>}
          </button>)}
        </div>
        <div className="dream-actions"><button onClick={() => pickEvent(offer.wave, null)}>不作停留</button></div>
      </div>}
      {vision && (report || popup === 'book') && <div className="dream-book">
        <p className="dream-kicker">{report ? `第 ${report.wave} 层 · 斩妖 ${report.kills}` : '幻境 · 所得神通'}</p>
        <h3>{report ? report.reason === 'defeat' ? '梦醒时分' : report.reason === 'victory' ? '踏破幻境' : '收势出梦' : '梦中签谱'}</h3>
        {report?.reason === 'defeat' && report.cause && <p>折于{report.cause}，不妨换一签。</p>}
        <p>{dreamFinds(vision) || '尚未拾得灵物'}</p>
        {vision.hud.encounterOutcome && <p>{vision.hud.encounterOutcome}</p>}
        <div className="dream-actions">{report ? <>
          <button data-dream-focus className="dream-gold" onClick={() => start(report.start)}>再入一梦</button>{leave}
        </> : close}</div>
        <div className="dream-record">{vision.hud.activeBoons.map(boon => <div key={boon.id}><BoonFace boon={boon} /></div>)}</div>
        <p>所获皆是幻影，不能带出塔外。</p>
      </div>}
    </div>}
  </section>;
}

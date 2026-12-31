import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { GameState, SystemId } from '../../types/game';
import { DISCLOSURE_NODE_MAP, type DisclosureNodeId } from '../../data/fiveDomainsContract';
import {
  LIGHT_TUTORIALS, breathTaken, pickedWeapon, scriptFor, springSite,
  type TutorialId,
} from '../../data/strongTutorials';
import {
  TARGET_TIMEOUT, finished, forgePlan, frictionCoach, frictionResolved, lessonComplete, lightEligible,
  nextTutorial, tutorialSeen, tutorialStep, veteran, type Surface, type FrictionCoach,
} from '../../engine/tutorialDirector';
import { battlePower } from '../../engine/arenaRules';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { inFurnaceWindow } from '../../engine/alchemyEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { equipRelicSlot } from '../../engine/gearSetEngine';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { useWorldStore as store } from '../../store/worldStore';
import { commitOriginalAction23, previewOriginalAction23 } from '../../store/natalCraft';
import { requestStarHallTab } from '../panels/star/starTabIntent';
import { HandCoach } from '../gameUi/HandCoach';
import type { SceneSheet } from '../layout/sheetRouting';
import type { Ceremony } from './UnlockCeremonyBanner';
import './strongTutorial.css';

interface Box { x: number; y: number; width: number; height: number }
interface Layout { boxes: Box[]; host: Element; width: number; height: number }
type SpotlightProps = {
  selector: string;
  tip: string;
  note?: string;
  index?: number;
  onSkip?: () => void;
  onMissing: () => void;
  onHit: (target: HTMLElement) => void;
  onShown?: () => void;
  children?: ReactNode;
};

// Only the actual visible part of each button can be lit, including buttons in
// clipped carousels or a native modal. Never move the document or the panorama.
function measure(el: HTMLElement, width: number, height: number): Box | null {
  if (!el.isConnected || el.matches(':disabled,[aria-disabled=true]') ||
    el.closest('[inert],[hidden],[aria-hidden=true]') || el.checkVisibility?.({ visibilityProperty: true }) === false) return null;
  const r = el.getBoundingClientRect();
  let x = Math.max(0, r.left), y = Math.max(0, r.top), right = Math.min(width, r.right), bottom = Math.min(height, r.bottom);
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const style = getComputedStyle(p);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    const clipX = style.overflowX !== 'visible', clipY = style.overflowY !== 'visible';
    if (!clipX && !clipY) continue;
    const b = p.getBoundingClientRect();
    if (clipX) { x = Math.max(x, b.left); right = Math.min(right, b.right); }
    if (clipY) { y = Math.max(y, b.top); bottom = Math.min(bottom, b.bottom); }
  }
  if (right - x < 8 || bottom - y < 8) return null;
  const top = document.elementFromPoint?.((x + right) / 2, (y + bottom) / 2);
  if (top && !el.contains(top)) return null;
  return { x: Math.round(x), y: Math.round(y), width: Math.round(right - x), height: Math.round(bottom - y) };
}

export function TutorialSpotlight(props: SpotlightProps) {
  const { selector, tip, note, index, children } = props;
  const strong = index !== undefined;
  const latest = useRef(props);
  latest.current = props;
  const mask = useId();
  const [layout, setLayout] = useState<Layout | null>(null);
  const [host, setHost] = useState<Element>(document.body);

  useLayoutEffect(() => {
    let frame = 0, timer = 0, acknowledgement = 0, stopped = false, shown = false;
    let previousRoot: Element | undefined;
    let nodes: HTMLElement[] = [];
    let last = '';
    const attempted = new WeakSet<HTMLElement>();
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { last = ''; });
    const fail = () => {
      if (stopped) return;
      stopped = true;
      nodes = [];
      setLayout(null);
      latest.current.onMissing();
    };
    const wait = () => { if (!timer) timer = window.setTimeout(fail, TARGET_TIMEOUT); };
    function follow() {
      if (stopped) return;
      const modal = Array.from(document.querySelectorAll('dialog[open]')).at(-1);
      const root = modal ?? document.body;
      const { innerWidth: width, innerHeight: height } = window;
      const targets: HTMLElement[] = [], boxes: Box[] = [];
      for (const el of root.querySelectorAll<HTMLElement>(selector)) {
        // A late illustration or a sheet transition can push the very same
        // button outside the scrollport. Reacquire it in the same frame.
        let box = measure(el, width, height);
        if (strong && !targets.length && (!box || !attempted.has(el)) &&
          !el.closest('.im-viewport') && !el.matches(':disabled,[aria-disabled=true]')) {
          attempted.add(el);
          // Keep both choices visible where possible. Scroll one local container at a time.
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const style = getComputedStyle(p);
            if (!/auto|scroll/.test(style.overflowX + style.overflowY)) continue;
            const r = el.getBoundingClientRect(), b = p.getBoundingClientRect();
            if (r.top < b.top || r.bottom > b.bottom) p.scrollTop += r.top + r.height / 2 - b.top - b.height / 2;
            if (r.left < b.left || r.right > b.right) p.scrollLeft += r.left + r.width / 2 - b.left - b.width / 2;
          }
          box = measure(el, width, height);
        }
        if (box) {
          targets.push(el);
          boxes.push(box);
          if (!selector.includes('curated-choose')) break;
        }
      }
      const changed = nodes.length !== targets.length || nodes.some((e, i) => e !== targets[i]);
      if (changed) {
        resize?.disconnect();
        targets.forEach(el => resize?.observe(el));
        nodes = targets;
      }
      const signature = JSON.stringify([width, height, boxes]);
      if (changed || last !== signature || root !== previousRoot) {
        previousRoot = root;
        setHost(root);
        setLayout(boxes.length ? { boxes, host: root, width, height } : null);
        last = signature;
      }
      if (!targets.length) wait();
      else {
        clearTimeout(timer);
        timer = 0;
        if (!shown) {
          shown = true;
          latest.current.onShown?.();
          if (strong && !document.activeElement?.matches('[data-guide="sect-found"] input'))
            targets[0].focus({ preventScroll: true });
        }
      }
      frame = requestAnimationFrame(follow);
    }
    function guard(event: Event) {
      const target = event.target;
      if (stopped || !(target instanceof Element)) return;
      if (target.closest('[data-tutorial-skip]') &&
        !(event instanceof KeyboardEvent && ['Escape', 'Tab'].includes(event.key))) return;
      const hit = nodes.find(el => el.contains(target));
      if (event.type === 'click' && hit) {
        // The last action needs either a receipt or a way out, even if a
        // stale business precondition leaves its button looking enabled.
        if (index === 2 && !acknowledgement) acknowledgement = window.setTimeout(fail, TARGET_TIMEOUT);
        latest.current.onHit(hit);
      }
      if (!strong) return;
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        latest.current.onSkip?.();
        return;
      }
      if (!nodes.length || nodes.some(el => !el.isConnected || el.matches(':disabled,[aria-disabled=true]'))) return;
      if (event instanceof KeyboardEvent && event.key === 'Tab') {
        const skip = document.querySelector<HTMLElement>('[data-tutorial-skip]');
        const cycle = skip ? [...nodes, skip] : nodes;
        cycle[(cycle.indexOf(target as HTMLElement) + (event.shiftKey ? -1 : 1) + cycle.length) % cycle.length]?.focus();
      } else if (hit || (target instanceof HTMLInputElement && target.closest('[data-guide="sect-found"]'))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    const events = strong ? ['pointerdown', 'pointerup', 'mousedown', 'click', 'keydown', 'contextmenu', 'wheel'] : ['click'];
    events.forEach(e => window.addEventListener(e, guard, { capture: true, passive: false }));
    wait();
    follow();
    return () => {
      stopped = true;
      resize?.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearTimeout(acknowledgement);
      events.forEach(e => window.removeEventListener(e, guard, true));
    };
  }, [selector, strong, index]);

  const first = layout?.boxes[0];
  const w = Math.min(236, (layout?.width ?? 260) - 24);
  const left = first ? Math.max(12, Math.min(layout!.width - w - 12, first.x + first.width / 2 - w / 2)) : 12;
  const bottom = first ? first.y + first.height : 0;
  const above = !!layout && !!first && bottom > layout.height - 144 && first.y > 120;
  const top = above ? first!.y - (note ? 104 : 84) : bottom + 36;
  return createPortal(<div className="tut-layer" data-tutorial-step={strong ? index! + 1 : 'light'} data-target={selector}
    data-near-top={first && first.y < 190 || undefined}>
    {children}
    {strong && <button type="button" className="tut-skip" data-tutorial-skip onClick={props.onSkip}>跳过本节</button>}
    {layout && first && <>
      {strong && <svg className="tut-mask" width={layout.width} height={layout.height} aria-hidden="true">
        <defs><mask id={mask}>
          <rect width="100%" height="100%" fill="white" />
          {layout.boxes.map((b,i) => <rect key={i} x={b.x-4} y={b.y-4} width={b.width+8} height={b.height+8} rx="11" fill="black" />)}
        </mask></defs>
        <rect width="100%" height="100%" fill="#020b10" fillOpacity=".73" mask={'url(#' + mask + ')'} />
      </svg>}
      {layout.boxes.map((b,i) => <span key={i} className="tut-frame" style={{ left:b.x-4, top:b.y-4, width:b.width+8, height:b.height+8 }} />)}
      <span className="tut-pointer" style={{ left: Math.min(layout.width - 42, first.x + first.width * .65), top: above ? first.y - 4 : bottom + 4 }} data-up={above}>
        <HandCoach />
      </span>
      <div className="tut-tip" role="status" style={{ top, left, width:w }}>
        {strong && <small>{index!+1} / 3</small>}<strong>{tip}</strong>{note && <span>{note}</span>}
      </div>
    </>}
  </div>, layout?.host ?? host);
}

const power = (s: GameState) => Math.round(battlePower(computeDerivedStats(s)));
const live = store.getState;
type Destination = 'hub' | 'world' | SystemId;
interface Props extends Surface {
  id: TutorialId | null;
  blocked: boolean;
  battle: boolean;
  defeat: number;
  navigate: (view: Destination) => void;
  open: (sheet: SceneSheet) => void;
  announce: (receipt: Ceremony | null) => void;
}

export function useTutorialDirector(enabled: boolean, epoch: number) {
  const ready = store(s => tutorialSeen(s, 'tut_ready'));
  useLayoutEffect(() => {
    // On a progressed save the legacy initializer marks every unlocked lesson done.
    // In particular that would erase a still-open comparison at the F15 edge.
    const s = live();
    if (enabled && !ready && !veteran(s) && !s.realmIndex && !s.bestTowerWave && !s.towerPeakWave && !s.towerInk.bouts)
      s.initializeTutorials();
  }, [ready, enabled, epoch]);
  return store(s => enabled && ready ? nextTutorial(s) : null);
}

function effectText(id: TutorialId, s: GameState, before: number) {
  const script = scriptFor(id);
  if (id === 'cave_formation') return '洞府产灵 ' + evaluateGameCave(s).totalQiPerSec.toFixed(1) + ' / 秒';
  if (id === 'gear_form_compare') return RELIC_MAP[s.equippedBySlot.weapon!]?.name + ' · 战力 ' + before + ' → ' + power(s);
  if (id === 'sect_founding') return s.sect.name + ' · 可招首徒';
  if (id === 'star_call_altar') {
    const owned = Object.keys(s.starGuardians?.owned ?? {}).length;
    const active = s.starGuardians?.activeSquad.length ?? 0;
    return '结缘 ' + owned + ' 位 · ' + (active ? active + ' 位已上阵' : '可在名册安排出战');
  }
  if (id === 'gear_enhance_main' || id === 'gear_forge_star')
    return '战力 ' + before + ' → ' + power(s);
  return script.title;
}

function canShow(id: TutorialId, sheet: Surface['sheet']) {
  if (!sheet) return true;
  switch (id) {
    case 'gear_form_compare': return sheet === 'shell:curated';
    case 'world_boss_1': return sheet === 'shell:world-boss';
    case 'rebirth_gate_first': return sheet === 'shell:artifacts';
    case 'nascent_clones': return sheet === 'clones:job:0';
    case 'gear_thunder_inscribe': return sheet === 'refining:payment';
    case 'concord_laws': return sheet.startsWith('laws:seal:');
    case 'pocket_cosmos_seal': return sheet.startsWith('cave:pocket');
    case 'mahayana_ascension': return sheet === 'prestige:ascension:start';
    default: return false;
  }
}

function Lesson({ id, ...props }: Props & { id: TutorialId }) {
  const script = scriptFor(id);
  const s = store();
  const granted = tutorialSeen(s, 'tut_grant:' + id);
  const [ui, observe] = useState<Partial<Surface>>({});
  const before = useRef<number | null>(null);
  const routed = useRef(false);
  const { view, sheet, battle, navigate, announce, open } = props;
  const seen: Surface = { ...props, ...ui };
  const done = lessonComplete(s, id, seen);
  const index = tutorialStep(s, id, seen);
  const active = !props.blocked && canShow(id, sheet);
  function finish(skipped: boolean) {
    const current = live();
    if (s.saveEpoch !== current.saveEpoch || !current.markTutorialBeat((skipped ? 'tut_skip:' : 'tut_done:') + id)) return;
    announce(skipped ? null : { title: script.payoff, detail: effectText(id, current, before.current ?? power(current)), result: true });
  }

  useLayoutEffect(() => {
    if (done && granted) { finish(false); return; }
    if (!active) return;
    if (!granted) {
      if (live().saveEpoch === s.saveEpoch && nextTutorial(live()) === id) live().claimTutorialStarterGrant(id);
      return;
    }
    if (before.current === null) {
      before.current = power(live());
      announce({ title: '云开见境 · ' + script.title, detail: script.gift });
    }
    if (battle || routed.current || sheet) return;
    routed.current = true;
    if (script.building && view !== 'hub') navigate('hub');
    else if (id === 'gear_enhance_main' && (props.gearTab !== 'enhance' || props.section !== 'gear')) navigate('gear');
    else if (id === 'core_tower_cultivation' && breathTaken(s)) navigate('combat');
    else if (id === 'star_call_altar' && view !== 'gear' && view !== 'talents') navigate('gear');
    else if (id === 'gear_form_compare' && pickedWeapon(s) && !ui.claimed) navigate('gear');
    else if (!['combat','hub','world','gear','talents','meridian'].includes(view)) navigate('combat');
  }, [active, granted, done, battle, sheet, id]);

  useEffect(() => {
    if (!active || !granted || done) return;
    if (id === 'core_tower_cultivation' && breathTaken(s) && view === 'meridian') navigate('combat');
    if (id === 'pocket_cosmos_seal' && view === 'cave' && !sheet) open('cave:pocket');
  }, [id, active, granted, done, view, sheet, s.mainQuest.meditate]);

  // UI-local result states (e.g. the raid arena) are not written into the save.
  // An activation alone cannot certify them. Wait for the actual destination.
  useLayoutEffect(() => {
    if (!active || !granted) return;
    function read() {
      const next: Partial<Surface> = {};
      if (id === 'world_boss_1') next.raid = !!document.querySelector('[data-world-boss-stage]');
      if (id === 'cave_formation') next.cavePreview = !!document.querySelector('[data-tutorial="place-spring"]');
      if (id === 'gear_form_compare') {
        const chosen = document.querySelector<HTMLElement>('[data-curated-claimed]')?.dataset.curatedClaimed;
        if (chosen) {
          next.claimed = chosen;
          if (!pickedWeapon(live())) live().markTutorialBeat('tut_pick:' + chosen);
        }
      }
      if (Object.keys(next).length) observe(old =>
        Object.entries(next).every(([k,v]) => old[k as keyof Surface] === v) ? old : { ...old, ...next });
    }
    read();
    if (!['world_boss_1','cave_formation','gear_form_compare'].includes(id)) return;
    const changes = new MutationObserver(read);
    changes.observe(document.body, { childList: true, subtree: true, attributes:true, attributeFilter:['data-tutorial'] });
    return () => changes.disconnect();
  }, [id, active, granted]);

  if (!active || !granted || done) return null;
  let { selector, tip } = script.steps[index];
  let extra: ReactNode;
  let note: string | undefined;
  const select = () => observe(old => ({ ...old, selected:true }));
  if (battle && index === 0 && id !== 'core_tower_cultivation' && id !== 'gear_form_compare') {
    selector = '[data-tutorial="take-break"]';
    tip = '先收战果，去试新招';
  }
  if (id === 'gear_form_compare' && index === 2) {
    const chosen = ui.claimed ?? pickedWeapon(s);
    if (chosen) {
      const patch = equipRelicSlot(s, 'weapon', chosen);
      if (patch) note = RELIC_MAP[chosen].name + ' · 战力 ' + power(s) + ' → ' + power({ ...s, ...patch });
      if (!sheet) {
        // The native receipt is transient. A reload keeps the picked id,
        // so offer the same equip action without reopening or rolling a box.
        selector = '[data-tutorial="resume-equip"]';
        extra = <button className="tut-action" data-tutorial="resume-equip" disabled={!patch}
          onClick={() => live().equipRelicSlot('weapon', chosen)}>佩戴{RELIC_MAP[chosen].name}</button>;
      }
    }
  }
  if (id === 'gear_forge_star' && index === 1) {
    const plan = forgePlan(s);
    extra = <button className="tut-action" data-tutorial="temper-sword" disabled={!plan || plan.cost > s.spiritStones} onClick={() => {
      const current = forgePlan(live());
      if (!current || current.cost !== plan?.cost) return;
      for (const target of current.actions) {
        const quote = previewOriginalAction23({ type:'growth', action:target });
        if (!quote.ok || !commitOriginalAction23(quote.ticket, { deliberate:true }).ok) { finish(true); return; }
      }
      select();
      navigate('gear');
    }}>{plan?.cost ? '淬满主兵 · ' + plan.cost + ' 灵石' : '主兵已满 · 回锋芒页'}</button>;
  }
  if (id === 'cave_formation' && index > 0) {
    const site = springSite(s);
    if (!site) {
      const center = Math.floor(s.caveGrid.length / 2);
      const spring = s.caveGrid[center][center+1].buildingId === 'spirit_spring';
      const placement = spring ? 'seed-field' : 'seed-spring';
      selector = '[data-tutorial="' + placement + '"]';
      tip = spring ? '泉边放灵田，点亮相生' : '先落水泉';
      extra = <button className="tut-action" data-tutorial={placement} onClick={() =>
        live().placeCaveBuilding(center, spring ? center : center + 1, spring ? 'herb_plot' : 'spirit_spring')}>
        {spring ? '落灵田' : '落水泉'}</button>;
    } else if (index === 1) selector = '[data-tutorial="site-' + site.row + '-' + site.col + '"]';
  }
  if (id === 'alchemy_furnace' && index === 2 && s.alchemy.batch && !inFurnaceWindow(s.alchemy.batch)) {
    // A real heating interval is longer than the DOM watchdog. Do not lock a disabled control.
    return <div className="tut-layer">
      <button className="tut-skip" data-tutorial-skip onClick={() => finish(true)}>跳过本节</button>
      <div className="tut-tip tut-wait" role="status">候火 · 炉心亮金再压</div>
    </div>;
  }
  return <TutorialSpotlight key={index + selector} selector={selector} tip={tip} note={note} index={index}
    onMissing={() => finish(true)} onSkip={() => finish(true)}
    onHit={el => {
      if (id === 'star_call_altar' && index === 0 && el.matches('[data-tutorial="stars"]'))
        requestStarHallTab('chart');
      if (index === 2 && id === 'gear_form_compare') before.current = power(live());
      if (index === 1 && ['gear_enhance_main', 'star_call_altar', 'sect_founding'].includes(id)) select();
      if (id === 'rebirth_gate_first' && el.matches('[data-artifact-item]'))
        requestAnimationFrame(() => {
          if (el.isConnected && el.getAttribute('aria-selected') === 'true')
            observe(old => ({ ...old, artifact:true }));
        });
    }}>{extra}</TutorialSpotlight>;
}

type Hint = { id: string; selector: string; tip: string };

function contextual(s: GameState, view: string, sheet?: Surface['sheet']): Hint | null {
  if (!veteran(s) && view === 'meridian' && overflowQiAmount(s) > 0 && !finished(s, 'overflow'))
    return { id:'overflow', selector:'[data-tutorial="temper"]', tip:'灵气满了，点淬体' };
  if (view === 'market' && lightEligible(s, 'market_black_and_target')) {
    const slot = s.bazaar.slots.findIndex(l => !l.sold && !l.locked && l.price > s.spiritStones);
    if (slot >= 0) return { id:'market_black_and_target', selector:'[data-market-fast-lock="' + slot + '"]', tip:'暂时买不起？先锁货' };
  }
  const cues: [DisclosureNodeId, boolean, string, string][] = [
    ['meridian_regular_and_advisor', view === 'meridian' && s.unlockedMeridians.includes('small_cycle'), '[data-cultivation-tab="meridian"]', '小周天已通，看看正经'],
    ['gear_affix_reforge', !!s.reforgeStones && view === 'gear', '[data-gear-subtab="inscribe"]', '洗练石可换词条'],
    ['alchemy_fire_and_pills', view === 'alchemy' && !!s.spiritFires.length, '[data-kiln="fires"]', '点异火匣，换种炉火'],
    ['gear_annals_bond', view === 'gear' && !s.natalWeaponId, '[data-gear-subtab="annals"]', '给常用兵器立本命契'],
    ['karma_realms', view === 'world' && !s.clearedKarmaRealms.length, '[data-world-card="karma"]', '秘境首胜可带回奇宝'],
    ['sword_counter_and_mastery', view === 'combat' && s.swordBreakerStance, '[data-tower="options"]', '战前可切换反拔剑式'],
    ['dual_laws_and_wheel', view === 'laws' && s.equippedLaws.length === 1, '[data-law-open]', '再织一道，试双法联动'],
  ];
  if (!sheet) for (const [id, match, selector, tip] of cues) {
    if (match && lightEligible(s, id)) return { id, selector, tip };
  }
  return null;
}

function hints(s: GameState, view: string, sheet?: Surface['sheet']): Hint | null {
  if (sheet && sheet !== 'shell:world-boss') return null;
  for (const id of Object.keys(LIGHT_TUTORIALS) as (keyof typeof LIGHT_TUTORIALS)[]) {
    const target = id === 'sword_deck_practice' || id === 'sect_vein_rts' ? 'world' :
      id === 'world_boss_2' ? 'world_boss' : DISCLOSURE_NODE_MAP[id].system;
    if (target === (sheet ? 'world_boss' : view) && lightEligible(s, id)) return { id, ...LIGHT_TUTORIALS[id] };
  }
  return contextual(s, view, sheet);
}

// One offer per visit. A pressure hint may follow the player through the
// dock into the recommended panel, while a scene hint never follows a route.
function GentleCoach({ view, section, sheet, defeat, gearTab }: Props) {
  const s = store();
  const entered = section === 'stars' && view === 'gear' ? 'talents' : view;
  const scope = entered + '/' + (sheet ?? '');
  const [hint, offer] = useState<(Hint & { scope: string }) | null>(null);
  const [friction, suggest] = useState<FrictionCoach | null>(null);
  const [spent, settle] = useState('');
  const failedAt = finished(s, 'defeat') ? 0 : defeat;

  useEffect(() => {
    if (!tutorialSeen(s, 'tut_ready')) return;
    if (friction) {
      const destination = friction.domain === 'armory' ? view === 'gear' || view === 'talents' : view === 'meridian';
      if (sheet || frictionResolved(s, friction) || (view !== 'combat' && !destination)) {
        settle(scope);
        suggest(null);
      }
      return;
    }
    if (spent === scope) return;
    if (spent) settle('');
    if (view === 'combat' && !sheet) {
      const stage = Number(document.querySelector<HTMLElement>('.vt-gate[data-tower-floor]')?.dataset.towerFloor);
      if (!stage) return;
      const coach = frictionCoach(s, failedAt || stage, !!failedAt);
      if (coach) {
        offer(null);
        suggest(coach);
        return;
      }
    }
    if (hint?.scope === scope) return;
    const proposal = hints(s, entered, sheet);
    if (proposal) offer({ ...proposal, scope });
    else if (hint) offer(null);
  }, [s, entered, sheet, failedAt, spent, friction, hint, view, scope]);

  useEffect(() => {
    if (!hint && !friction) return;
    const timer = setTimeout(() => { settle(scope); offer(null); suggest(null); }, friction ? 15000 : 8000);
    return () => clearTimeout(timer);
  }, [hint, friction, scope]);
  const close = () => { settle(scope); offer(null); suggest(null); };
  if (friction && !sheet && !frictionResolved(s, friction)) {
    const { reason, action, domain } = friction;
    let selector = '[data-domain-tab="' + domain + '"]', tip: string = friction.tip;
    if (view !== 'combat') {
      if (action === 'enhance' && (view === 'gear' || view === 'talents')) {
        selector = section !== 'gear' ? '[data-armory-section="gear"]' :
          gearTab !== 'enhance' ? '[data-gear-subtab="enhance"]' : '[data-guide="gear-enhance"]';
        tip = '强化主兵，再战这关';
      } else if (domain === 'cultivation' && view === 'meridian') {
        selector = action === 'breakthrough' ? '[data-tutorial="breakthrough"]' : '[data-guide="dantian"]';
        tip = action === 'breakthrough' ? '点这里，突破当前境界' : '点自己，补一口灵气';
      } else return null;
    }
    return <TutorialSpotlight selector={selector} tip={tip} onShown={() => {
      live().markTutorialBeat('tut_done:' + reason);
      if (failedAt && reason !== 'defeat') live().markTutorialBeat('tut_done:defeat');
    }} onHit={target => { if (target.matches('[data-guide="dantian"]')) close(); }} onMissing={close} />;
  }
  return hint?.scope === scope && <TutorialSpotlight key={hint.id} selector={hint.selector} tip={hint.tip}
    onShown={() => live().markTutorialBeat('tut_done:' + hint.id)} onHit={close} onMissing={close} />;
}

export function StrongTutorialOverlay(props: Props) {
  if (props.id) return <Lesson key={props.id} {...props} id={props.id} />;
  if (props.blocked || props.battle) return null;
  return <GentleCoach {...props} />;
}

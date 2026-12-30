import { createElement, use, useReducer, type ComponentType } from 'react';
import { isSceneIntroId } from '../../data/systems';
import type { GameState, SystemId } from '../../types/game';
import { SCENE_ART, SceneUnavailable } from './SceneUi';
import './sceneTransition.css';

// URLs, not imports of applied styles. Vite fingerprints each sheet, so a new
// build cannot silently reuse yesterday's CSS. No worker intercepts navigation.
import sceneStamps from '../../styles/scene-stamps.css?url';
import gear from '../../styles/scene-gear.css?url';
import combat from '../../styles/scene-combat.css?url';
import cave from '../../styles/scene-cave.css?url';
import meridian from '../../styles/scene-meridian.css?url';
import alchemy from '../../styles/scene-alchemy.css?url';
import market from '../../styles/scene-market.css?url';
import talents from '../../styles/scene-talents.css?url';
import clones from '../../styles/scene-clones.css?url';
import codex from '../../styles/scene-codex.css?url';
import laws from '../../styles/scene-laws.css?url';
import refining from '../../styles/scene-refining.css?url';
import workshops from '../../styles/scene-workshops.css?url';
import sect from '../../styles/scene-sect.css?url';
import arena from '../../styles/scene-arena.css?url';
import school from '../../styles/scene-school.css?url';
import prestige from '../../styles/scene-prestige.css?url';
import duel from '../../styles/scene-duel.css?url';
import ledgers from '../../styles/scene-ledgers.css?url';

type Priority = 'low' | 'high';
const sheets = new Map<string, Promise<void>>();
// Keep extracted rules *ahead* of component overrides no matter which scene
// the player enters first. The mount stylesheet is already in place here.
const overrides = typeof document !== 'undefined' ? document.createComment('scene overrides') : null;
if (overrides) document.head.append(overrides);

function paint(href: string, priority: Priority, component = false) {
  const existing = sheets.get(href);
  if (existing) return existing;
  if (component) {
    // Another (non-core) lazy surface may already own this shared sheet.
    const other = document.querySelector<HTMLLinkElement>(`link[rel="stylesheet"][href="${href}"]`);
    if (other?.sheet) return Promise.resolve();
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  if (component) link.crossOrigin = 'anonymous';
  link.fetchPriority = priority;
  // fetchpriority alone still gives CSS high priority in Chromium. A sheet
  // for a future scene shouldn't block painting the mountain, even on 3G.
  if (priority === 'low') link.media = 'not all';
  link.href = href;
  const loading = new Promise<void>((resolve, reject) => {
    link.onload = () => {
      if (link.media) link.media = 'all';
      resolve();
    };
    link.onerror = () => {
      sheets.delete(href);
      link.remove();
      reject(new Error('Scene stylesheet unavailable'));
    };
  });
  sheets.set(href, loading);
  document.head.insertBefore(link, component ? null : overrides);
  return loading;
}

let hints: Record<string, string[]> | undefined;
function resources(id: string, priority: Priority) {
  const jobs: Promise<void>[] = [];
  if (!hints) {
    try { hints = JSON.parse(document.getElementById('scene-hints')?.textContent || '{}'); }
    catch { hints = {}; } // Never block a real visit on an optional hint.
  }
  // The generated, inert list contains only this route's static dependencies.
  // Lend the same links to Vite; don't fetch source text or execute it twice.
  for (const href of hints?.[id] ?? []) {
    const css = href.endsWith('.css');
    if (css && id !== 'book') {
      jobs.push(paint(href, priority, true));
      continue;
    }
    if (priority !== 'low' || document.querySelector(`link[href="${href}"]`)) continue;
    // The book is owned by the mountain. Prefetch its immutable CSS into
    // the HTTP cache, leaving Vite's styling barrier intact on early clicks.
    const link = document.createElement('link');
    if (css && !link.relList.supports('prefetch')) continue;
    link.rel = css ? 'prefetch' : 'modulepreload';
    link.as = css ? 'style' : 'script';
    link.fetchPriority = 'low';
    link.crossOrigin = 'anonymous';
    link.href = href;
    if (css) jobs.push(new Promise<void>(resolve => {
      link.onload = () => resolve();
      link.onerror = () => { link.remove(); resolve(); };
    }));
    else link.onerror = () => link.remove();
    document.head.append(link);
  }
  return jobs;
}

// One request per route. The module and styles start in the SAME task.
// A fulfilled route doesn't even suspend for a microtask (or trigger a
// second React fallback/entrance). No instance is mounted by a warmup.
function surface<P extends object>(load: () => Promise<ComponentType<P>>, styles: string[] = [], id?: string) {
  let ready: ComponentType<P> | undefined;
  let pending: Promise<ComponentType<P> | null> | undefined;
  function start(priority: Priority) {
    if (pending) return pending;
    const jobs = [sceneStamps, ...styles].map(url => paint(url, priority));
    if (id) jobs.push(...resources(id, priority));
    pending = Promise.all([Promise.all(jobs), load()])
      .then(([, panel]) => ready = panel, () => null);
    return pending;
  }
  function Panel(props: P) {
    const [, refresh] = useReducer((n: number) => n + 1, 0);
    const View = ready ?? use(start('high'));
    return View ? createElement(View, props) : createElement(SceneUnavailable, { retry() { pending = undefined; refresh(); } });
  }
  return Object.assign(Panel, { async warm(priority: Priority = 'high') {
    const request = start(priority);
    // Don't poison the foreground read after a failed speculative request.
    if (!await request && pending === request) pending = undefined;
  } });
}

export const panels = {
  gear: surface(() => import('../panels/GearPanel').then(m => m.GearPanel), [gear], 'gear'),
  forge: surface(() => import('../panels/ForgeHallPanel').then(m => m.ForgeHallPanel), [workshops], 'forge'),
  annals: surface(() => import('../panels/AnnalsHallPanel').then(m => m.AnnalsHallPanel), [workshops], 'annals'),
  combat: surface(() => import('../panels/CombatPanel').then(m => m.CombatPanel), [combat], 'combat'),
  cave: surface(() => import('../panels/CavePanel').then(m => m.CavePanel), [cave], 'cave'),
  world: surface(() => import('../world/WorldMapStage').then(m => m.default), [], 'world'),
  alchemy: surface(() => import('../panels/AlchemyPanel').then(m => m.AlchemyPanel), [alchemy], 'alchemy'),
  meridian: surface(() => import('../panels/MeridianPanel').then(m => m.MeridianPanel), [meridian], 'meridian'),
  market: surface(() => import('../panels/MarketPanel').then(m => m.MarketPanel), [market]),
  laws: surface(() => import('../panels/LawsPanel').then(m => m.LawsPanel), [laws]),
  refining: surface(() => import('../panels/RefiningPanel').then(m => m.RefiningPanel), [refining, workshops]),
  clones: surface(() => import('../panels/ClonePanel').then(m => m.ClonePanel), [clones]),
  talents: surface(() => import('../panels/TalentsPanel').then(m => m.TalentsPanel), [talents]),
  codex: surface(() => import('../panels/CodexPanel').then(m => m.CodexPanel), [codex]),
  sect: surface(() => import('../panels/SectPanel').then(m => m.SectPanel), [duel, sect]),
  arena: surface(() => import('../panels/ArenaPanel').then(m => m.ArenaPanel), [duel, arena]),
  school: surface(() => import('../panels/SchoolPanel').then(m => m.SchoolPanel), [duel, school]),
  prestige: surface(() => import('../panels/PrestigePanel').then(m => m.PrestigePanel), [duel, prestige]),
};

export const CultivationDuel = surface(() => import('../panels/CultivationDuel').then(m => m.CultivationDuel), [duel]);
export const ClosedDaoDuel = surface(() => import('../panels/CultivationDuel').then(m => m.ClosedDaoDuel), [duel]);
export const StoryDuel = surface(() => import('../panels/CultivationDuel').then(m => m.StoryDuel), [duel]);
export const SceneIntroSheet = surface(() => import('../modals/SceneIntroSheet').then(m => m.SceneIntroSheet), [], 'intro');
export const BreakthroughGatesSheet = surface(() => import('./GoalCompass').then(m => m.BreakthroughGatesSheet));
export const DaoBodySheet = surface(() => import('../modals/DaoBodySheet').then(m => m.DaoBodySheet), [ledgers]);
export const DaoLadderSheet = surface(() => import('./DaoLadderSheet').then(m => m.DaoLadderSheet), [ledgers]);
export const QuestScrollSheet = surface(() => import('../modals/QuestScrollSheet').then(m => m.QuestScrollSheet), [ledgers]);
export const CuratedPickModal = surface(() => import('../modals/CuratedPickModal').then(m => m.CuratedPickModal), [ledgers]);
export const LongevityChestSheet = surface(() => import('../modals/LongevityChestSheet').then(m => m.LongevityChestSheet), [ledgers]);
export const OfflineBriefingModal = surface(() => import('../modals/OfflineBriefingModal').then(m => m.OfflineBriefingModal), [ledgers]);
export const GlossaryPopover = surface(() => import('../glossary/GlossaryPopover').then(m => m.GlossaryPopover), [ledgers]);

// Only warm the surface itself: no panel, battle instance, art book, or
// game clock is mounted, and no story is opened or recorded as read.
const extras = {
  book: () => import('../chronicle/ChronicleBook'),
  lamp: () => import('../chronicle/StoryHub'),
  gates: () => import('../world/MountainRoutes'),
  compass: BreakthroughGatesSheet.warm,
  body: DaoBodySheet.warm,
};
export type Destination = keyof typeof panels | keyof typeof extras;
type Progress = Pick<GameState, 'unlockedSystems' | 'sceneIntrosSeen'>;
type Connection = EventTarget & { saveData?: boolean; effectiveType?: string };
const connection = () => (navigator as Navigator & { connection?: Connection }).connection;
function canSpeculate() {
  const net = connection();
  return !document.hidden && navigator.onLine !== false && !net?.saveData &&
    net?.effectiveType !== '2g' && net?.effectiveType !== 'slow-2g';
}

export function scenePaintings(id: SystemId) {
  if (id === 'gear') return [SCENE_ART.gear, SCENE_ART.combat]; // moon lattice
  if (id === 'alchemy') return [SCENE_ART.alchemy, '/art/spirit/ding.webp'];
  return [SCENE_ART[id]];
}
const paintings = new Map<string, Promise<void>>();
function warmPainting(url: string, priority: Priority) {
  const existing = paintings.get(url);
  if (existing) return existing;
  const image = new Image();
  image.fetchPriority = priority;
  image.decoding = 'async';
  image.src = url;
  const job = image.decode().catch(() => { paintings.delete(url); });
  paintings.set(url, job);
  return job;
}

async function prepare(id: Destination, progress: Progress, priority: Priority) {
  if (!canSpeculate()) return;
  if (!isSceneIntroId(id)) {
    if (id === 'world') return panels.world.warm(priority);
    if (id === 'book' && priority === 'low') {
      await Promise.all(resources('book', priority));
      if (!canSpeculate()) return;
    }
    return extras[id]();
  }
  if (!progress.unlockedSystems.includes(id)) return;
  const intro = id !== 'meridian' && id !== 'combat' && !progress.sceneIntrosSeen.includes(id);
  await Promise.all([
    panels[id].warm(priority), intro && SceneIntroSheet.warm(priority),
    ...scenePaintings(id).map((url, i) => warmPainting(url, i ? 'low' : priority)),
  ]);
}

// Existing mountain stamps have no route id. Their icons are stable even
// when a player renames the sect or the label changes after ascension.
const stamps: Record<string, SystemId> = {
  activity: 'meridian', sparkles: 'talents', orbit: 'laws', 'rotate-ccw': 'prestige',
  'shopping-bag': 'market', flame: 'alchemy', zap: 'refining', 'book-marked': 'codex',
  landmark: 'sect', 'users-round': 'clones', 'scroll-text': 'school', swords: 'arena',
};
export function intent(button: HTMLElement, quest: () => Destination | undefined, paths: boolean): Destination | undefined {
  const { story, hubEntry, guide } = button.dataset;
  if (story === 'book' || story === 'lamp') return story;
  if (guide === 'breakthrough' && button.matches('.hub-gate-chip')) return paths ? 'body' : 'compass';
  if (hubEntry === 'quest') return quest();
  if (hubEntry === 'gates' || hubEntry === 'world') return hubEntry;
  const system = hubEntry?.replace(/^dock-/, '');
  if (isSceneIntroId(system)) return system;
  if (button.matches('.hub-mountain-stamp:not(.is-rescue)')) {
    const icon = button.querySelector('.hub-landmark-icon svg');
    if (icon) for (const key of Object.keys(stamps)) if (icon.classList.contains('lucide-' + key)) return stamps[key];
  }
}

let deferUntil = 0;
export function anticipate(id: Destination, progress: Progress) {
  deferUntil = performance.now() + 600;
  void prepare(id, progress, 'high').catch(() => undefined);
}

/** Start after interaction + the last critical mountain image. One destination
 * at a time, with a breath between them; resume after tab or network changes.
 * Visibility / data-saving are rechecked inside every actual idle callback. */
export function idleScenes(root: HTMLElement, progress: Progress) {
  const net = connection();
  const order: Destination[] = !progress.sceneIntrosSeen.length ? [] : ['gear', 'combat', 'cave', 'world',
    progress.unlockedSystems.includes('alchemy') ? 'alchemy' : 'meridian', 'book'];
  const queue = order.filter(id => !isSceneIntroId(id) || progress.unlockedSystems.includes(id));
  let timer = 0;
  let idle = 0;
  let running = false;
  let stopped = false;

  function cancel() {
    window.clearTimeout(timer);
    if (idle) window.cancelIdleCallback?.(idle);
  }
  function schedule(delay: number) {
    cancel();
    if (stopped || running || !queue.length || !canSpeculate()) return;
    timer = window.setTimeout(() => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(next, { timeout: 850 });
      else next();
    }, delay);
  }
  function next() {
    idle = 0;
    if (stopped || !canSpeculate()) return;
    if (performance.now() < deferUntil || root.querySelector('dialog[open]') ||
      [...root.querySelectorAll<HTMLImageElement>('.hub-mountain img')].some(image => !image.complete)) {
      schedule(200);
      return;
    }
    const id = queue.shift();
    if (!id) return;
    running = true;
    void prepare(id, progress, 'low').catch(() => undefined).finally(() => {
      running = false;
      schedule(net?.effectiveType === '3g' ? 300 : 120);
    });
  }
  const restart = () => schedule(1300);
  restart();
  document.addEventListener('visibilitychange', restart);
  window.addEventListener('online', restart);
  net?.addEventListener?.('change', restart);
  return () => {
    stopped = true;
    cancel();
    document.removeEventListener('visibilitychange', restart);
    window.removeEventListener('online', restart);
    net?.removeEventListener?.('change', restart);
  };
}

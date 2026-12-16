import { saveSession } from '../../store/saveSession';
import { closedDaoTrial, swordTombBoonChoices } from '../../engine/daoExamEngine';
import type { GameState } from '../../types/game';
import { advance, emptyProfile, finished, forms, startJourney, type Journey, type JourneyStep, type Plan, type Profile } from './journey';
import { tomb } from './world';
import { owner, stamp } from './swordOwner';

export { owner, stamp };

// Keep the original local lookup key. The envelope, not the key, marks
// which battle rules generated the action stream.
const key = 'wendao:sword-deck:v1';
const currentVersion = 2;
const maxLength = 524288;

type Owner = ReturnType<typeof owner>;
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const int = (x: unknown, lo = 0, hi = 0xffffffff): x is number =>
  typeof x === 'number' && Number.isSafeInteger(x) && x >= lo && x <= hi;
const form = (x: unknown): x is Plan['form'] => forms.some(id => id === x);

function readPlan(x: Record<string, unknown>): Plan | undefined {
  const { mode, form: primary, secondary, index, from, seed, embers } = x;
  if ((mode !== 'trial' && mode !== 'tomb' && mode !== 'exam') || !form(primary) || !form(secondary) ||
      !int(index, 1, 15) || !int(from, 0, 5) || !int(seed)) return;
  if (embers !== undefined && (mode !== 'tomb' || !int(embers, 0, 2))) return;
  return { mode, form: primary, secondary, index, from, seed, embers };
}

function validProfile(x: unknown): x is Profile {
  if (!obj(x) || !int(x.serial) || !Array.isArray(x.trials) || !Array.isArray(x.visits) || !Array.isArray(x.scrolls)) return false;
  return x.trials.length <= 5 && x.trials.every(i => int(i, 1, 5)) && x.visits.length <= 7 &&
    x.visits.every(i => int(i, 1, 7)) && x.scrolls.length <= 5 && x.scrolls.every(form);
}
function readStep(x: unknown): JourneyStep | undefined {
  if (!obj(x)) return;
  switch (x.type) {
    case 'switch': case 'soul': case 'domain': case 'end': return { type: x.type };
    case 'play': return int(x.uid) ? { type: 'play', uid: x.uid } : undefined;
    case 'potion': return int(x.slot, 0, 1) ? { type: 'potion', slot: x.slot } : undefined;
    case 'lane': return int(x.index, 0, 2) ? { type: x.type, index: x.index } : undefined;
    case 'reward': return int(x.index, -1, 2) && (x.relicIndex === undefined || int(x.relicIndex, -1, 1))
      ? { type: 'reward', index: x.index, relicIndex: x.relicIndex } : undefined;
    case 'camp': return int(x.index, 0, 2) && (x.uid === undefined || int(x.uid))
      ? { type: 'camp', index: x.index, uid: x.uid } : undefined;
  }
}

// Never deserialize a winning flag, inventory, hand, gap or enemy as truth.
// Rebuild the exact launch from the current world and replay accepted inputs.
function replay(s: GameState, profile: Profile, raw: unknown): Journey | undefined {
  if (!obj(raw) || !Array.isArray(raw.actions) || raw.actions.length > 4096) return;
  const plan = readPlan(raw);
  if (!plan) return;
  let current = startJourney(s, profile, plan);
  for (const step of raw.actions) {
    const a = readStep(step);
    if (!current || !a) return;
    current = advance(current, a, s);
  }
  if (!current || finished(current) || JSON.stringify(current) !== JSON.stringify(raw)) return;
  if (current.formal && current.run && (current.run.floor !== s.swordTrials.tombCleared ||
      (!swordTombBoonChoices(s).length && !closedDaoTrial(s, tomb)))) return;
  return current;
}

type Page = { profile: Profile; active?: Journey; note?: string };
export function packPage(who: Owner, profile: Profile, active?: Journey) {
  const page = { version: currentVersion, owner: who, profile, active };
  return JSON.stringify({ ...page, check: stamp(JSON.stringify(page)) });
}
export function readPage(s: GameState, who: Owner, raw: string | null): Page {
  const blank = { profile: emptyProfile() };
  if (!raw) return blank;
  const damaged = { ...blank, note: '旧剑笺已漫漶，主卷无恙。可另起一局。' };
  if (raw.length > maxLength) return damaged;
  try {
    const page: unknown = JSON.parse(raw);
    if (!obj(page) || (page.version !== 1 && page.version !== currentVersion) || !validProfile(page.profile) || !obj(page.owner)) return damaged;
    const { check, ...body } = page;
    if (stamp(JSON.stringify(body)) !== check) return damaged;
    const then = page.owner;
    if (JSON.stringify(then) !== JSON.stringify(who)) {
      // Only local recollections follow an observed succession. Even there,
      // no unfinished combat, proof or reward crosses a lifetime boundary.
      const passed = then.replaced === who.replaced && int(then.life, 1) && then.life < who.life &&
        s.lives?.history.some(leaf => leaf.life === then.life && leaf.start === then.start);
      return passed ? { profile: page.profile } : blank;
    }
    if (!page.active) return { profile: page.profile };
    // V1 profiles are portable. Their live draws, powers and reward rolls
    // are not: never resolve previous actions under a different card pool.
    if (page.version === 1) return { profile: page.profile,
      note: '剑谱已换，未完的旧局不能续。旧日胜迹、残卷与主卷都在。' };
    const active = replay(s, page.profile, page.active);
    return { profile: page.profile, active, note: active ? undefined : '剑招或行装已变，旧局不续。主卷仍在。' };
  } catch { return damaged; }
}

export function openPage(s: GameState) {
  try {
    const who = owner(s, saveSession.beforeReplace());
    let expected = localStorage.getItem(key);
    const page = readPage(s, who, expected);
    function fresh() {
      try { return localStorage.getItem(key) === expected; } catch { return false; }
    }
    function store(profile: Profile, active?: Journey) {
      if (!fresh()) return false;
      const raw = packPage(who, profile, active);
      if (raw.length > maxLength) return false;
      try {
        localStorage.setItem(key, raw);
        expected = raw;
        return fresh();
      } catch { return false; }
    }
    return { ...page, who, fresh, store };
  } catch {
    return { profile: emptyProfile(), active: undefined, who: owner(s, null),
      note: '此处暂不能留笺。请检查存档再来。', fresh: () => false, store: () => false };
  }
}

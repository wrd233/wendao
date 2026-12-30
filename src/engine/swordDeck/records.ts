// This is the whole read boundary used by the book and the Tiandao draft.
// No persisted prose, cards, command history, seed or equipment IDs are ever
// exposed to either. An invalid scrap is left in place, never a fresh grant.
import { SWORD_PATHS } from '../../data/swordDeck/paths';
import { COMBAT_FORMS, type CombatFormId } from '../combat/combatForm';
import { worldYear } from '../chronicle/livesClock';
import { SAVE_KEY } from '../../saveKey';
import type { GameState } from '../../types/game';
// Corruption check, not a signature. Both the replay and the small, separately
// readable keepsake use precisely the V1 identity, including the import fence.
export function stamp(raw: string): number {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) h = Math.imul(h ^ raw.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function owner(s: GameState, replaced: string | null) {
  return { life: s.reincarnationCount + 1, era: s.ascensionCount, seed: s.idleClock?.seed ?? s.lastSavedAt >>> 0,
    start: s.lives?.start ?? 1, replaced: stamp(replaced ?? '') };
}

export const gloryKey = 'wendao:sword-glory:v1';
type Owner = ReturnType<typeof owner>;
export interface SwordNote {
  life: number;
  start: number;
  year: number;
  feat: 'exam' | 'tomb' | 'tempered';
  level: number;
  form: CombatFormId;
  path?: string;
}
interface Archive {
  version: 1;
  owner: Owner;
  notes: SwordNote[];
  embers: number;
  // Keep only paid attempts, not the main save. The inscription is chosen
  // and fixed by startRefining before the first strike.
  pending?: { relic: string; tier: 'violet' | 'karmic'; affix: string; began: number };
  burns: number[];
}

const object = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x);
const int = (x: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isSafeInteger(x) && x >= min && x <= max;

function validNote(n: unknown): n is SwordNote {
  return object(n) && int(n.life, 1) && int(n.start, 1) && int(n.year, n.start) &&
    typeof n.form === 'string' && Object.hasOwn(COMBAT_FORMS, n.form) &&
    (n.path === undefined || SWORD_PATHS.some(name => name === n.path)) &&
    ((n.feat === 'exam' && int(n.level, 1, 7)) || (n.feat === 'tomb' && (n.level === 6 || n.level === 15)) ||
      (n.feat === 'tempered' && n.level === 0));
}

function valid(x: unknown): x is Archive {
  if (!object(x) || x.version !== 1 || !object(x.owner) || !Array.isArray(x.notes) ||
      x.notes.length > 96 || !x.notes.every(validNote) || !int(x.embers, 0, 2) ||
      !Array.isArray(x.burns) || x.burns.length > 64 || !x.burns.every(v => int(v, 0, 0xffffffff))) return false;
  const { pending, owner: who } = x;
  if (pending !== undefined && (!object(pending) || !int(pending.began) ||
      !['violet', 'karmic'].some(id => pending.tier === id) ||
      typeof pending.relic !== 'string' || typeof pending.affix !== 'string')) return false;
  return int(who.life, 1) && int(who.era) && int(who.start, 1) && int(who.seed, 0, 0xffffffff) &&
    int(who.replaced, 0, 0xffffffff);
}

function decode(raw: string, s: GameState, now: Owner): Archive | undefined {
  if (raw.length > 32768) return;
  const x: unknown = JSON.parse(raw);
  if (!object(x)) return;
  const { check, ...stored } = x;
  if (stamp(JSON.stringify(stored)) !== check || !valid(stored)) return;
  const then = stored.owner;
  const blank: Archive = { version: 1, owner: now, embers: 0, notes: [], burns: [] };
  const same = then.replaced === now.replaced && then.seed === now.seed && then.life === now.life &&
    then.era === now.era && then.start === now.start;
  // A witnessed successive lifetime inherits poems, never underworld fuel.
  const previous = (life: number, start: number) =>
    s.lives?.history.find(leaf => leaf.life === life && leaf.start === start);
  if (!same && (then.replaced !== now.replaced || then.life >= now.life || !previous(then.life, then.start))) return blank;
  const notes = stored.notes.filter(n => n.life === now.life
    ? n.start === now.start && n.year <= worldYear(s)
    : n.year <= (previous(n.life, n.start)?.end ?? 0));
  return same ? { ...stored, notes } : { ...blank, notes };
}

export function readArchive(s: GameState) {
  try {
    const who = owner(s, localStorage.getItem(SAVE_KEY + ':beforeReplace'));
    const raw = localStorage.getItem(gloryKey);
    const page: Archive | undefined = raw === null
      ? { version: 1, owner: who, embers: 0, notes: [], burns: [] } : decode(raw, s, who);
    if (!page) return;
    return { page, raw };
  } catch { return; }
}

// The seven exam ranks are closed; the equipment view need not request the
// complete book calendar to pronounce them.
const examRank = (level: number) => '〇一二三四五六七'[level];

export function swordAnnals(s: GameState) {
  return (readArchive(s)?.page.notes ?? []).map(({ life, year, feat, level, form, path }) => {
    const school = COMBAT_FORMS[form].name;
    const style = path ? school + '·' + path : school;
    const title = feat === 'exam' ? '寒山初胜 · 第' + examRank(level) + '剑'
      : feat === 'tempered' ? '百炼破劫斩' : '古剑冢 · ' + (level === 6 ? '沉潭六关' : '深冢十五关');
    const text = feat === 'exam' ? '寒山问剑，初以「' + style + '」胜过第' + examRank(level) + '剑。对坐松下，未言输赢。'
      : feat === 'tempered' ? '留一道劫雷在鞘中，夜夜温之，竟成「百炼破劫斩」。'
      : '我自古剑冢' + (level === 6 ? '沉潭六关' : '深处十五关') + '归。拂尽剑衣，袖底犹藏一式「' + style + '」。';
    return { life, year, title, text, school, path };
  });
}

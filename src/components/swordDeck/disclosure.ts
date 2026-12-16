import { SWORD_TOMB_STAGES } from '../../data/swordDao';
import { daoTier } from '../../engine/daoLadderEngine';
import type { Battle } from '../../engine/swordDeck';
import type { GameState } from '../../types/game';
import type { Journey } from './journey';
import type { owner } from './swordOwner';

export type Phase = 1 | 2 | 3;
export type Chapter = 'shallow' | 'deep' | 'arts';
export type ChapterBook = ReturnType<typeof chapterBook>;

// Neither a practice victory nor a local recollection confers a right.
// The main save's actual six victories and current rank are authoritative.
export function swordPhase(world: GameState): Phase {
  if (world.swordTrials.tombCleared < SWORD_TOMB_STAGES.length) return 1;
  return daoTier(world, 'gear_soul') >= 5 ? 3 : 2;
}

export function recommendation(phase: Phase, cleared: number, offer: boolean, preferShallow: boolean) {
  if (phase === 1 && cleared === 0 && offer) return 'rehearse';
  return phase === 3 && !preferShallow ? 'deep' : 'shallow';
}

// An older admissible deep run may predate the new six-victory entrance.
// Resume that exact game, including moves already part of a recorded build.
// A fresh journey still goes through the presentation and real kit checks.
export function revealArts(phase: Phase, j: Journey) {
  if (j.mode === 'trial') return false;
  return phase > 1 || (j.mode === 'tomb' && j.index === 15) ||
    j.actions.some(({ type }) => type === 'switch' || type === 'soul' || type === 'domain');
}

export function artsLesson(b: Battle) {
  const lines = [
    b.secondary && !b.switched && '易兵换招，每合一次',
    b.soulReady && '唤器魂助攻',
    b.domainReady && '一举补满剑势',
  ].filter(Boolean);
  if (!lines.length) return;
  return lines.join('；') + '。';
}

const chapterKey = 'wendao:sword-deck:chapters:v1';
const chapters: Chapter[] = ['shallow', 'deep', 'arts'];

// Match the companion's life and import boundary without storing save
// bytes. A blocked or damaged preference store can only repeat a story.
export function chapterBook(who: ReturnType<typeof owner>) {
  const id = [who.life, who.era, who.seed, who.start, who.replaced].join('.');
  const seen = new Set<Chapter>();
  function read() {
    try {
      const raw = localStorage.getItem(chapterKey);
      if (!raw || raw.length > 512) return;
      const data: unknown = JSON.parse(raw);
      if (data && typeof data === 'object' && 'id' in data && data.id === id &&
          'seen' in data && Array.isArray(data.seen)) {
        for (const mark of chapters) if (data.seen.includes(mark)) seen.add(mark);
      }
    } catch { /* Keep the session's page turns in memory. */ }
  }
  read();
  return {
    has(mark: Chapter) { return seen.has(mark); },
    remember(...marks: Chapter[]) {
      read();
      if (marks.every(mark => seen.has(mark))) return;
      for (const mark of marks) seen.add(mark);
      try { localStorage.setItem(chapterKey, JSON.stringify({ id, seen: [...seen] })); }
      catch { /* This is a hint, never a failed game save. */ }
    },
  };
}

import type { GameState } from '../../types/game';
import { livesOf } from './livesClock';
import type { OpeningMark } from './livesTypes';

export const motives = {
  sword:   { title: '为手中剑', line: '山道窄。若有狼，我走前头。' },
  alchemy: { title: '为炉中丹', line: '想让咳了一冬的人，睡个好觉。' },
  travel:  { title: '为看遍九州', line: '想看看，江水在哪儿变咸。' },
} as const satisfies Record<Exclude<OpeningMark, 'blank'>, { title: string; line: string }>;

export function firstLine(mark?: OpeningMark) {
  if (!mark || mark === 'blank') return;
  const { title, line } = motives[mark];
  return '初世起心 · ' + title + '。' + line;
}

/** Called only by the live entrance, never on replay. Idle time may have
 * accrued since arrival: copy the *current* book, not the opening frame. */
export function inscribeOpening(s: GameState, mark: OpeningMark): Partial<GameState> | null {
  if (s.reincarnationCount || s.ascensionCount || s.realmIndex || s.mainQuest.meditate ||
      s.lives?.prologue !== undefined || typeof mark !== 'string' || (mark !== 'blank' && !Object.hasOwn(motives, mark))) return null;
  return { lives: { ...livesOf(s), prologue: mark } };
}

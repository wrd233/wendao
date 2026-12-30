import { FIRST_DUEL, MENTOR_INTENTS, READ_TABLE } from '../../data/swordDeck/tutorial';
import { createBattle, stepBattle } from './battle';
import { freshCard } from './pack';
import type { Battle, BattleAction } from './types';

/** Deliberately neither a Journey nor a trial number. No owner, reward, or save handle. */
export interface Tutorial {
  readonly battle: Battle;
  readonly cursor: number;
}

export function startTutorial(): Tutorial {
  // Give the learner a tempered 横舟 (12 instead of 9). The real card cost,
  // mitigation, damage rounding, break window and killing blow are untouched.
  const deck = [
    { ...freshCard('guard', 1), upgraded: true }, freshCard('strike', 2),
    freshCard('sunder', 3), freshCard('finish', 4),
  ];
  const b = createBattle({
    mode: 'tomb', elite: true, seed: 1301, enemyRank: 6, playerRank: 1, form: 'flying_sword', deck,
  });
  b.hand = deck.slice(0, 2);
  b.draw = deck.slice(2);
  b.enemy.name = '陆青松';
  b.enemy.hp = b.enemy.maxHp = 43;
  b.enemy.poise = b.enemy.basePoise = b.enemy.maxPoise = 13;
  b.enemy.intent = { ...MENTOR_INTENTS[0] };
  return { battle: b, cursor: 0 };
}

export function tutorialGuide({ battle, cursor }: Tutorial):
  ((typeof FIRST_DUEL)[number] & { target: number | 'end' }) | undefined {
  const line = FIRST_DUEL[cursor];
  if (!line || battle.result !== 'playing') return;
  const target = line.id === 'end' ? 'end' : battle.hand.find(card => card.id === line.id)?.uid;
  if (target !== undefined) return { ...line, target };
}

/** A disabled control, stale tap or repeated release must not advance the script.
 * The only input changed after 收剑 is the mentor's new declaration; including
 * the actual 10-point hit, draw and reshuffle, resolution is all stepBattle. */
export function stepTutorial(state: Tutorial, action: BattleAction): Tutorial {
  const guide = tutorialGuide(state);
  if (!guide || (guide.target === 'end' ? action.type !== 'end'
    : action.type !== 'play' || guide.target !== action.uid)) return state;
  const battle = stepBattle(state.battle, action);
  if (battle === state.battle) return state;
  if (action.type === 'end' && battle.turn === 2 && battle.result === 'playing') {
    battle.enemy.intent = { ...MENTOR_INTENTS[1] };
  }
  return { battle, cursor: state.cursor + 1 };
}

export type LessonChapter = 'read' | 'duel' | 'draft';
export interface Lesson {
  readonly chapter: LessonChapter;
  readonly glance: number;
  readonly duel: Tutorial;
}

export function startLesson(chapter: LessonChapter = 'read'): Lesson {
  return { chapter, glance: 0, duel: startTutorial() };
}

type LessonAction = { type: 'read'; area: (typeof READ_TABLE)[number]['id'] } | BattleAction;

/** One acknowledgement names the exact panel it saw. Stale clicks, stray casts and
 * events after the finishing blow cannot skip ahead or start a second exercise. */
export function stepLesson(lesson: Lesson, action: LessonAction): Lesson {
  if (action.type === 'read') {
    if (lesson.chapter !== 'read' || READ_TABLE[lesson.glance]?.id !== action.area) return lesson;
    const glance = lesson.glance + 1;
    return { ...lesson, glance, chapter: glance < READ_TABLE.length ? 'read' : 'duel' };
  }
  if (lesson.chapter !== 'duel') return lesson;
  const duel = stepTutorial(lesson.duel, action);
  return duel === lesson.duel ? lesson : {
    ...lesson, duel, chapter: duel.battle.result === 'won' ? 'draft' : 'duel',
  };
}

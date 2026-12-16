import { CARDS } from '../../data/swordDeck/cards';
import { worldYear } from '../../engine/chronicle/livesClock';
import type { GameState } from '../../types/game';
import type { SwordNote } from '../../engine/swordDeck/records';
import type { Journey } from './journey';
import { updateArchive } from './keepsake';
import { stamp } from './swordOwner';

export { readEmbers } from './keepsake';

// Score what was played, not the colour the player clicked. Count the final
// encounter twice; the surviving tomb deck breaks ties.
function style(j: Journey) {
  const scores = new Map<string, number>();
  function add(id: string, weight: number) {
    const path = CARDS[id]?.path;
    if (path) scores.set(path, (scores.get(path) ?? 0) + weight);
  }
  for (const [id, count] of Object.entries(j.run?.byCard ?? {})) add(id, count * 1000);
  for (const [id, count] of Object.entries((j.run?.battle ?? j.battle)?.stats.byCard ?? {})) add(id, count * 1000);
  for (const card of j.run?.deck ?? []) add(card.id, card.upgraded ? 2 : 1);
  return [...scores].sort((a, b) => b[1] - a[1])[0]?.[0];
}

// Called by the live desk only after it accepts an action and saves the
// checkpoint/proof. Reconstructing an old page never calls this function.
export function recordFame(s: GameState, before: Journey, after: Journey) {
  if (before.mode === 'trial' || before.mode !== after.mode || before.seed !== after.seed ||
      before.index !== after.index || after.actions.length !== before.actions.length + 1) return true;
  const exam = after.mode === 'exam' && before.battle?.result === 'playing' && after.battle?.result === 'won'
    && after.battle.enemy.rank === after.index;
  const tomb = after.mode === 'tomb' && before.run?.phase === 'battle' && after.run?.phase === 'complete'
    && after.run.floor === after.run.depth && after.run.depth === after.index && after.run.battle?.result === 'won';
  const burned = (after.run?.seedTempered ?? 0) - (before.run?.seedTempered ?? 0);
  const tempered = (after.run?.tempered ?? after.battle?.stats.tempered ?? 0) >
    (before.run?.tempered ?? before.battle?.stats.tempered ?? 0);
  if (!exam && !tomb && !tempered && burned <= 0) return true;
  return updateArchive(s, page => {
    if (burned > 0) {
      const mark = stamp([after.seed, after.index, after.actions.length, after.run?.seedTempered].join(':'));
      if (!page.burns.includes(mark)) {
        page.embers = Math.max(0, page.embers - burned);
        page.burns = [...page.burns, mark].slice(-64);
      }
    }
    const { life, start } = page.owner;
    const add = (feat: SwordNote['feat'], level: number) => {
      const path = feat === 'tempered' ? undefined : style(after);
      if (page.notes.some(n => n.life === life && n.feat === feat && n.level === level &&
        (feat !== 'tomb' || n.form === after.form && n.path === path))) return;
      page.notes.push({ life, start, year: worldYear(s), feat, level, form: after.form, path });
    };
    if (tempered) add('tempered', 0);
    if (exam) add('exam', after.index);
    if (tomb) add('tomb', after.index);
    page.notes = page.notes.slice(-96);
  });
}

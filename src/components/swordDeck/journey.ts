import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { canExpedition, canEnterSwordTomb } from '../../engine/swordDaoEngine';
import { closedDaoTrial, swordTombBoonChoices } from '../../engine/daoExamEngine';
import { CAMP_CHOICES } from '../../data/swordDeck/routes';
import {
  actTomb, campTomb, createBattle, createTomb, createTrial, enterTomb, rewardTomb,
  stepBattle, type Battle, type BattleAction, type CombatFormId, type TombRun,
} from '../../engine/swordDeck';
import type { GameState } from '../../types/game';
import { boonRelic, exam, openTomb, swordKit, tomb } from './world';

export type Mode = 'trial' | 'exam' | 'tomb';
export type JourneyStep = BattleAction | { type: 'lane'; index: number } | { type: 'reward'; index: number; relicIndex?: number }
  | { type: 'camp'; index: number; uid?: number };

export type Plan = {
  mode: Mode;
  form: CombatFormId;
  secondary: CombatFormId;
  index: number; // trial number, examiner rank or tomb depth
  from: number;
  seed: number;
  // A launch input, never the live count after a discharge or later forge.
  embers?: number;
};
export type Journey = Plan & {
  actions: JourneyStep[];
  formal: boolean;
  gap: number;
  battle?: Battle;
  run?: TombRun;
};

export interface Profile {
  serial: number;
  trials: number[];
  scrolls: CombatFormId[];
  visits: number[];
}

export const currentBattle = (j: Journey) => j.run?.battle ?? j.battle;
export const finished = (j: Journey) => j.run
  ? j.run.phase === 'complete' || j.run.phase === 'lost'
  : j.battle?.result !== 'playing';

export const emptyProfile = (): Profile => ({ serial: 0, trials: [], scrolls: [], visits: [] });
export const forms = Object.keys(COMBAT_FORMS) as CombatFormId[];
export function recordOutcome(j: Journey, p: Profile): Profile {
  if (!finished(j) || currentBattle(j)?.result !== 'won') return p;
  const append = <T,>(xs: T[], x: T) => xs.includes(x) ? xs : xs.concat(x);
  if (j.mode === 'trial') return { ...p, trials: append(p.trials, j.index) };
  if (j.mode === 'exam') return { ...p, visits: append(p.visits, j.index) };
  return j.index === 15 ? { ...p, scrolls: append(p.scrolls, j.form) } : p;
}

export function startJourney(s: GameState, p: Profile, plan: Plan): Journey | undefined {
  const { mode, form, secondary, index, from, seed } = plan;
  const base = { mode, form, secondary, index, from, seed, actions: [], formal: false, gap: 0 };
  if (!Number.isInteger(index) || !Number.isInteger(from)) return;
  if (mode === 'trial') {
    return index > 0 && index <= 5 ? { ...base, battle: createTrial(index) } : undefined;
  }

  const kit = swordKit(s, form, secondary, p.scrolls);
  if (kit.form !== form) return; // A locked primary cannot claim another form's scroll.
  if (mode === 'exam' && index >= 1 && index <= 7) {
    const ticket = closedDaoTrial(s, exam);
    const formal = ticket?.tier === index;
    if (s.realmIndex < 4 && !formal) return;
    const gap = formal ? ticket.terms.gap : 0;
    return { ...base, formal, gap, battle: createBattle({
      ...kit, mode, seed, enemyRank: index, proofGap: formal ? gap : undefined,
    }) };
  }
  if (mode !== 'tomb' || !openTomb(s) || (index !== 6 && index !== 15) || (index === 15 && !canExpedition(s))) return;
  if (from < 0 || from > 5 || from > s.swordTrials.tombCleared || (index === 15 && from !== 0)) return;
  const formal = index === 6 && canEnterSwordTomb(s) && !!s.tamedSwordSpirits.includes(s.boundSwordSpirits[s.natalWeaponId!]);
  // 深冢借势只在这一次远征生效，绝不把牌局临时权限写回道阶。
  if (index === 15) {
    kit.playerRank = 7;
    kit.soul = true;
    kit.secondary = secondary !== form ? secondary : form === 'flying_sword' ? 'heavy_melee' : 'flying_sword';
  }
  // Pending boons may arise legitimately *after* a stage on reload. Before
  // entering another node they must be resolved against the main world.
  const embers = plan.embers ?? 0;
  if (!Number.isInteger(embers) || embers < 0 || embers > 2) return;
  return { ...base, formal, embers, run: createTomb({
    ...kit, mode, seed, embers, enemyRank: 1, depth: index, floor: from, proofGap: formal ? 0 : undefined,
  }) };
}

export function advance(j: Journey, a: JourneyStep, s: GameState): Journey | undefined {
  if (finished(j)) return;
  const run = j.run;
  const actions = [...j.actions, a];
  if (a.type === 'lane') {
    if (!run || run.phase !== 'map') return;
    if (j.formal && run.floor === s.swordTrials.tombCleared &&
        (swordTombBoonChoices(s).length || !closedDaoTrial(s, tomb))) return;
    const prior = run.depth === 6 && run.floor > 0 ? s.swordTrials.tombBoons[run.floor - 1] : undefined;
    const input = { ...run, options: { ...run.options, boon: prior && boonRelic[prior] } };
    const next = enterTomb(input, a.index);
    return next !== input ? { ...j, actions, run: next } : undefined;
  }
  if (a.type === 'reward') {
    if (!run || run.phase !== 'reward') return;
    const next = rewardTomb(run, a.index, a.relicIndex);
    return next !== run ? { ...j, actions, run: next } : undefined;
  }
  if (a.type === 'camp') {
    if (!run || run.phase !== 'camp' || run.campId === undefined) return;
    const pick = CAMP_CHOICES[run.campId]?.[a.index];
    if (!pick) return;
    const next = campTomb(run, pick.kind, a.uid);
    return next !== run ? { ...j, actions, run: next } : undefined;
  }
  if (run) {
    if (run.phase !== 'battle') return;
    const next = actTomb(run, a);
    return next !== run ? { ...j, actions, run: next } : undefined;
  }
  if (!j.battle) return;
  const next = stepBattle(j.battle, a);
  return next !== j.battle ? { ...j, actions, battle: next } : undefined;
}

export function settlement(before: Journey, after: Journey) {
  if (!before.formal || currentBattle(before)?.result !== 'playing' || currentBattle(after)?.result !== 'won') return;
  if (before.mode === 'exam') return { kind: 'exam' as const, level: before.index, gap: before.gap };
  if (before.run && after.run && after.run.floor === before.run.floor + 1)
    return { kind: 'tomb' as const, level: before.run.floor, gap: 0 };
}

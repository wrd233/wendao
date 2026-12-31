import { DAO_IDS, DAO_MIN_REALMS } from '../../../../src/data/daoLadder';
import type { GameState, SingularityId as Dao } from '../../../../src/types/game';
import { createGrandInitialState } from '../../../../src/engine/saveEngine';
import { advanceDaoDay, backgroundDaoPatch, daoMasteryDetail, DAO_PRACTICE_XP_EVENTS as weights,
  grantDaoPracticeExpPatch, grantFirstProof } from '../../../../src/engine/daoMasteryEngine';
import { STUDY_DAY } from '../../../../src/engine/progressionEconomy/daoStudy';

const base = (): GameState => ({ ...createGrandInitialState(100), realmIndex: 10 });
function event<D extends Dao>(s: GameState, id: D, name: keyof typeof weights[D] & string, n = 1) {
  if (n) Object.assign(s, grantDaoPracticeExpPatch(s, id, Number(weights[id][name]) * n, name));
}
const close = (s: GameState) => Object.assign(s, advanceDaoDay(s, STUDY_DAY));

// 受控日历，不假定能从在线分钟直接生出 XP。每天只提交列明的已完成事件。
// 实证列以已满足条件且考验获胜为前提，并受最低境界与各道累计实证分钟限制。
const realmStarts = [1,2,3,5,8,12,17,22,32,45,60,90];
const exams: Record<Dao, [number, number, number[]]> = {
  gear_soul: [0,.24,[5,18,35,70,130,220,360]], talent_sovereign: [1,.12,[3,18,40,80,160,260,400]],
  cave_world: [2,.08,[4,18,42,76,140,210,310]], alchemy_sage: [4,.18,[3,15,38,68,90,140,200]],
  meridian_innate: [0,.12,[3,14,30,95,115,155,230]], market_tycoon: [3,.16,[12,36,80,165,245,370,520]],
  sect_court: [5,.10,[8,35,70,125,210,330,470]],
};
// The control uses the original Wave 1 calendar. In the stress arm, observed
// end-of-day realms, clears and paid draws constrain the first 30 study days.
// After D30 a specialist stays in their highest demonstrated realm to train.
type Sample = { realm: number; wins: number; pulls: number }
export function profile(minutes: 5 | 15 | 45, focus?: Dao, combat?: Sample[]) {
  const s = base();
  const rows = new Map(DAO_IDS.map(id => [id, { raw: [] as number[], capped: [] as number[],
    exam: [] as number[], effective: [] as number[] }]));
  const [wins,raids,calls,brews,tempers,buys,replies] = {
    5: [1,0,1,1,1,1,1], 15: [2,1,2,3,3,2,2], 45: [6,2,4,8,4,4,3],
  }[minutes];
  for (let day = 1; day <= 1000; day++) {
    const sample = combat?.[day - 1];
    const prior = combat?.[day - 2];
    const r = s.realmIndex = sample?.realm ?? (combat ? Math.max(...combat.map(x => x.realm))
      : realmStarts.filter(start => day >= start).length - 1);
    const primary = (id: Dao) => !focus || id === focus;
    if (r >= 2) Object.assign(s, backgroundDaoPatch(s, STUDY_DAY));
    if (r >= 5) Object.assign(s, backgroundDaoPatch(s, STUDY_DAY, 120));
    if (primary('gear_soul') || focus === 'talent_sovereign') {
      const levels = Math.min(focus ? 5 : wins, sample ? sample.wins - (prior?.wins ?? 0) : Infinity);
      event(s, 'gear_soul', 'stage', levels);
      if (r >= 1) event(s, 'talent_sovereign', 'lead', levels);
      if (r >= 2 && (!sample || levels)) {
        event(s, 'gear_soul', 'raid', raids);
        event(s, 'talent_sovereign', 'raid', raids);
      }
    }
    if (r >= 1 && primary('talent_sovereign')) event(s, 'talent_sovereign', 'call', Math.min(calls, sample ? sample.pulls - (prior?.pulls ?? 0) : Infinity));
    if (r >= 4 && primary('alchemy_sage')) {
      event(s, 'alchemy_sage', 'brew', focus ? 6 : brews);
      event(s, 'alchemy_sage', 'suppress', Math.floor((focus ? 6 : brews) / 4));
    }
    if (r >= 2 && primary('meridian_innate')) event(s, 'meridian_innate', 'temper', focus ? 4 : tempers);
    if (r >= 3 && primary('market_tycoon')) event(s, 'market_tycoon', 'buy', focus ? 4 : buys);
    if (r >= 5 && primary('sect_court')) event(s, 'sect_court', 'dispatch', focus ? 3 : replies);
    if (primary('cave_world') && r >= 2) {
      const chapters = Math.max(0, Math.min(5, Math.floor((day - 2) * minutes * (focus ? .48 * .7 : .65 * .08) / 12.5)));
      Object.assign(s, grantFirstProof(s, 'cave_world', Array.from({ length: chapters * 2 }, (_, i) => String(i))));
    }
    close(s);
    for (const [id, row] of rows) {
      if (focus && id !== focus) continue;
      const [realm,share,cost] = exams[id];
      const proof = Math.max(0, day - realmStarts[realm] + 1) * minutes * (focus ? .32 * .7 : .15 * share);
      const n = row.exam.length;
      if (n < 7 && proof >= cost[n] && r >= DAO_MIN_REALMS[id][n]) {
        row.exam.push(day);
        s.daoTiers[id] = n + 1;
      }
      const detail = daoMasteryDetail(s, id);
      while (row.raw.length < detail.rawNaturalTier) row.raw.push(day);
      while (row.capped.length < detail.cappedNaturalTier) row.capped.push(day);
      while (row.effective.length < detail.effectiveTier) row.effective.push(day);
    }
    if (focus && rows.get(focus)!.effective.length === 7) break;
  }
  return rows;
}

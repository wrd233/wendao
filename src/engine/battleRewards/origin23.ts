// An origin identifies one admitted transaction. Possessing its key never authorizes a reward.
import type { GameState } from '../../types/game';
import { collectRelics } from '../equipmentCollection';
import { grantTreasure } from '../gachaEngine';

export type AwardOrigin23 = Readonly<{ source: 'tower' | 'sweep' | 'arena'; sourceId: string; eventKey: string }>;
export function awardOrigin23(s: Pick<GameState, 'ascensionCount' | 'reincarnationCount'>,
  source: AwardOrigin23['source'], sourceId: string, batch: string | number): AwardOrigin23 {
  return { source, sourceId, eventKey: [s.ascensionCount, s.reincarnationCount, source, sourceId, batch].join(':') };
}

// V21's two-argument operations ignore the third argument. The independently integrated
// three-argument version consumes it; keep the complete returned patch (including new fields).
type OriginGrant<F extends (...args: never[]) => unknown> = (...args: [...Parameters<F>, origin?: AwardOrigin23]) => ReturnType<F>;
export const collectWithOrigin: OriginGrant<typeof collectRelics> = collectRelics;
export const grantWithOrigin: OriginGrant<typeof grantTreasure> = grantTreasure;

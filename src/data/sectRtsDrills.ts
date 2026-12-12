import type { RtsMap, RtsRoot, RtsSide } from './sectRts';
import { defineRtsMap } from './sectRtsMaps';

export const DRILL_RTS_MAPS = {
  drill_flank: defineRtsMap({ ai: 'turtle', duration: 35,
    rows: ['. . c . . c . .', '. c+/14:left . p-2/19!:goal . c . .', 'c+!:home c+/14:right . . . c . .', '. c . . s . c .'],
    crosses: ['02-left-home-31', '05-goal-right-34', '15-25-36', 'right-goal'] }),
  drill_forge: defineRtsMap({ ai: 'turtle', duration: 45,
    rows: ['. c+/24:smith . . c . c .', 'c+!:home . . c-/54!:goal . t . c', '. c+/24:kiln . . f . c .', '. c . c . s . .'],
    crosses: ['smith-home-kiln-31', 'smith-goal-kiln', '04-goal-24-33', '06-15-26-35', '17-26'] }),
  drill_recapture: defineRtsMap({ ai: 'rusher', duration: 30,
    rows: ['. c . c . c . .', 'c+/17!:home . c+3/8:goal . . c-!/30:enemy . c', '. c . c . c . .', 'c . s . c . . .'],
    crosses: ['01-home-21-30', '03-goal-23-32', '05-enemy-25-34', '17-25'] }),
  drill_lament: defineRtsMap({ ai: 'rusher', duration: 40,
    rows: ['. c . c . c . .', 'c+!/35:home . p-/22!:goal . . c-/22:enemy . c', '. c . f . s . .', 'c . c . c . . .'],
    crosses: ['01-home-21-30', '03-goal-23-32', '05-enemy-25-34', '17-25', 'home-03', 'goal-25'] }),
  drill_rush_punish: defineRtsMap({ ai: 'attrition', duration: 35,
    rows: ['. . c . . c . .', '. c+!/27:home . c-2/9!:goal . c . .', 'c . c+/24:wing . c-2/9:outpost . c .', '. c . f . c . .'],
    crosses: ['02-home-20-31', '05-goal-wing-33', '15-outpost-35', 'wing-outpost', '26-35'] }),
} satisfies Record<string, RtsMap>;

export type RtsDrillId = keyof typeof DRILL_RTS_MAPS;
export interface RtsDrill {
  mapId: RtsDrillId;
  name: string;
  advice: string;
  daoTier: number;
  root: RtsRoot;
  faith: number;
  morale: number;
  enemyMorale?: number;
  rewards: { faith: number; stones: number };
  objective: 'flank' | 'forge' | 'recapture' | 'lament' | 'rush';
  target: string;
  waves?: readonly { side: RtsSide; from: string; to: string; troops: number; travel: number }[];
  upgrading?: readonly string[];
}
export const RTS_DRILLS: readonly RtsDrill[] = [
  { mapId: 'drill_flank', name: '双翼合围', advice: '让双营剑兵同时抵达重关。', daoTier: 1, root: 'metal', faith: 0, morale: 0,
    rewards: { faith: 100, stones: 200 }, objective: 'flank', target: 'goal' },
  { mapId: 'drill_forge', name: '炉火铸锋', advice: '将双营转为剑炉，再借炉火攻关。', daoTier: 2, root: 'earth', faith: 0, morale: 0,
    rewards: { faith: 140, stones: 280 }, objective: 'forge', target: 'goal' },
  { mapId: 'drill_recapture', name: '一息护脉', advice: '赶在失守后一息内夺回前营，或守住敌军最后一波。', daoTier: 2, root: 'earth', faith: 45, morale: 0,
    rewards: { faith: 180, stones: 350 }, objective: 'recapture', target: 'goal',
    waves: [{ side: 'enemy', from: 'enemy', to: 'goal', troops: 22, travel: 3.4 },
      { side: 'player', from: 'home', to: 'goal', troops: 2, travel: 2.18 }] },
  { mapId: 'drill_lament', name: '悲愿逆转', advice: '借悲愿积蓄香火，以玄冰和沧澜夺回关隘。', daoTier: 2, root: 'water', faith: 132, morale: 0, enemyMorale: 400,
    rewards: { faith: 220, stones: 440 }, objective: 'lament', target: 'goal',
    waves: [{ side: 'enemy', from: 'enemy', to: 'home', troops: 14, travel: 6.8 }] },
  { mapId: 'drill_rush_punish', name: '焚营断粮', advice: '用炎锋猛扑正在升阶的木营。', daoTier: 3, root: 'fire', faith: 45, morale: 0,
    rewards: { faith: 260, stones: 520 }, objective: 'rush', target: 'goal', upgrading: ['goal', 'outpost'] },
];

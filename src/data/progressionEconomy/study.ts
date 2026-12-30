import { WORLD_BOSS_RAID_DURATION_SEC } from '../playerLoopContract';
import type { SingularityId } from '../../types/game';

// 账号账本，读档、兵解和飞升都保留进度。主动经验按有效日结，后台各道单独递减。
// 道学用于自然阶位，受当世境界限制；不计入钱包、战斗票据或其他乘区。
export const STUDY_DAY = 86400;
export const STUDY_RULES = {
  opening: 1440, refill: 480, capacity: 3360, perMinute: 36, dailyMax: 1260,
  perHour: 15, perTrip: 3, maxTrips: 120, fullCredit: 3200, tailDivisor: 5,
} as const;

// [账号唯一证据数上限，单证 XP]
export const FIRST_PROOFS = {
  gear_soul: [5, 200], talent_sovereign: [4, 150], cave_world: [10, 620],
  alchemy_sage: [5, 300], meridian_innate: [6, 320], market_tycoon: [3, 180], sect_court: [16, 280],
} as const satisfies Record<SingularityId, [number, number]>;

export const DAO_PRACTICE_XP_EVENTS = {
  gear_soul: { stage: 48, enhance: 36, star: 180, raid: 160 },
  talent_sovereign: { call: 12, promote: 180, gu: 60, aperture: 150, lead: 56, raid: 160 },
  cave_world: { formation: 180 },
  alchemy_sage: { brew: 50, suppress: 140, battlePill: 65 },
  meridian_innate: { node: 190, temper: 80, tribulation: 450 },
  market_tycoon: { buy: 72, lockPurchase: 72, appraisal: 420 },
  sect_court: { disciple: 120, dispatch: 48 },
} as const satisfies Record<SingularityId, Record<string, number>>;

// 同一局的带队与讨伐只在剑道折算一次。抽卡、买物等消耗不生成额外练习时间。
export const STUDY_RESULT_SECONDS: Partial<Record<SingularityId, Record<string, number>>> = {
  gear_soul: { stage: 45, raid: WORLD_BOSS_RAID_DURATION_SEC },
  alchemy_sage: { brew: 40 }, meridian_innate: { temper: 25 },
  market_tycoon: { appraisal: 600 }, sect_court: { dispatch: 25 },
};

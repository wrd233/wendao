import { getEffectiveCapsWithDao } from '../../realmCapEngine'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import { DAO_CAP_OVERRIDE_TABLE, REALM_CAP_TABLE, REINCARNATION_ARTIFACT_MAP } from '../../../data/playerLoopContract'
import { MAX_ITEM_STARS } from '../../../data/gacha'
import type { GameState } from '../../../types/game'
import type { Original23 } from '../lifetime/types'

export const MAX_ENHANCE_LEVEL = 200

export function effectiveWeaponEnhanceCap(state: Parameters<typeof getEffectiveCapsWithDao>[0], stars: number): number {
 const caps = getEffectiveCapsWithDao(state)
 const starLimit = stars >= MAX_ITEM_STARS ? caps.realm.weaponLevelCap : Math.max(1, Math.floor(stars)) * 20
 return Math.min(starLimit, caps.realm.weaponLevelCap) + (caps.weaponLevelCap - caps.realm.weaponLevelCap)
}

// Legacy quotes only supply stars and realm. A V11 purchase/target quote also has a physical weapon.
export function enhanceCapFor(
 o: Pick<Original23, 'stars'> & Partial<Pick<Original23, 'species'>>,
 s: Pick<GameState, 'realmIndex' | 'ascensionCount'> & Partial<GameState>,
): number {
 if (s.grandTowerScale === 600 && o.species && RELIC_MAP[o.species]?.slot === 'weapon') {
  return effectiveWeaponEnhanceCap(s, o.stars)
 }
 const stars = Math.max(1, Math.min(MAX_ITEM_STARS, o.stars))
 if (stars < MAX_ITEM_STARS) return stars * 20
 if (s.realmIndex >= 7 || s.ascensionCount > 0) return 200
 if (s.realmIndex >= 5) return 150
 return 100
}

// Beyond the old Lv.200 curve continue the marginal gain on a logarithmic slope.
const MAX_LIFT = Math.max(...DAO_CAP_OVERRIDE_TABLE.swordWeaponLevelLift) +
 Math.max(...REINCARNATION_ARTIFACT_MAP.kunlun_forge_anvil.starValues)
export const MAX_LIFTED_ENHANCE = Math.max(...REALM_CAP_TABLE.map(r => r.weaponLevelCap)) + MAX_LIFT

// 当前境界会随轮回降回炼气，换兵也会移走强化。存档和首次履历只核对该星阶历世可能达到的上界。
export function historicalEnhanceCap(s: Pick<GameState, 'grandTowerScale'>, o: Pick<Original23, 'stars' | 'species'>) {
 if (s.grandTowerScale !== 600 || RELIC_MAP[o.species]?.slot !== 'weapon') return MAX_ENHANCE_LEVEL
 return o.stars === MAX_ITEM_STARS ? MAX_LIFTED_ENHANCE : Math.max(MAX_ENHANCE_LEVEL, o.stars * 20 + MAX_LIFT)
}

export function enhanceMultiplierFor(level: number): number {
 const lv = Math.max(0, Math.min(MAX_LIFTED_ENHANCE, Math.floor(level)))
 if (lv > MAX_ENHANCE_LEVEL) return Number((enhanceMultiplierFor(MAX_ENHANCE_LEVEL) *
  (1 + .24 * Math.log1p((lv - MAX_ENHANCE_LEVEL) / 20))).toFixed(6))
 if (lv <= 0) return 1
 if (lv < 5) return Number((1.12 ** lv).toFixed(6))
 if (lv < 10) return Number((2 * 1.065 ** (lv - 5)).toFixed(6))

 // Retain the original Lv.100 anchor and all immortal growth, including ten-level pulses.
 const mortal = Math.min(lv, 100) - 10
 const immortal = Math.max(0, lv - 100)
 const target = 1.02 ** 100 * 1.05 ** 10
 const step = (target / (3 * 1.05 ** 9)) ** (1 / 90)
 // 各段终值保持原曲线。将段内部分复利留给整十级，避免抬高下一域入场怪物。
 const cycles = Math.floor(mortal / 10)
 const share = lv < 20 ? .18 : .32
 const mult = 3 * step ** (cycles * 10 + mortal % 10 * share) * 1.05 ** cycles
 const upper = Math.floor(immortal / 10)
 return Number((mult * 1.012 ** (upper * 10 + immortal % 10 * .4) * 1.03 ** upper).toFixed(6))
}

export function isEnhanceMilestone(level: number): boolean {
 return level === 5 || level > 0 && level <= MAX_LIFTED_ENHANCE && level % 10 === 0
}

export function nextEnhanceMilestone(level: number, cap: number): number | null {
 const next = level < 5 ? 5 : (Math.floor(Math.max(0, level) / 10) + 1) * 10
 return next <= cap ? next : null
}

export function enhanceStepDelta(next: number): number {
 if (next <= 0 || next > MAX_LIFTED_ENHANCE) return 0
 return Number((enhanceMultiplierFor(next) - enhanceMultiplierFor(next - 1)).toFixed(6))
}

export function enhanceBonusFor(level: number): number {
 return Number((enhanceMultiplierFor(level) - 1).toFixed(6))
}

export function enhanceCumulativeCost(level: number): number {
 const lv = Math.max(0, Math.min(MAX_LIFTED_ENHANCE, Math.floor(level)))
 let sum = 0
 for (let i = 1; i <= lv; i++) sum += trainingPrice24('enhance', i).stones
 return sum
}

export function smithPrice24(method:'plain'|'field'|'directed'){
 return {stones:method==='plain'?12:method==='field'?40:80,units:method==='directed'?2:1}
}


/** Cost to attain the new level, not cumulative; no affordability or grant authority. */
export function trainingPrice24(kind:'enhance'|'star'|'refine'|'quality',next:number) {
 switch(kind){
 case 'enhance': {
  let stones: number
  if (next <= 5) stones = 12 * next
  else if (next <= 20) stones = Math.round(66 * 1.045 ** (next - 6))
  else if (next <= 40) stones = Math.round(138 * 1.092 ** (next - 21))
  else if (next <= 60) stones = Math.round(820 * 1.102 ** (next - 41))
  else if (next <= 80) stones = Math.round(5750 * 1.095 ** (next - 61))
  else if (next <= 100) stones = Math.round(35500 * 1.072 ** (next - 81))
  else if (next <= 150) stones = Math.round(142000 * 1.032 ** (next - 101))
  else stones = Math.round(690000 * 1.025 ** (next - 151))
  return {stones,essence:0}
 }
 case 'star':return {stones:12*next,essence:3*next}
 case 'refine':return {stones:5+4*next,essence:4+2*next}
 case 'quality':return {stones:320*next,essence:16*next}
 }
}

/** Alternatives, not stacked bonuses. All still require genuine use, realm, material and grade headroom. */
export function qualityWays24(o:Pick<Original23,'stars'|'enhance'|'spirit'>){
 const ways:('mixed'|'stars'|'enhancement'|'warmth')[]=[]
 if(o.stars>=3&&(o.enhance??0)>=2)ways.push('mixed')
 if(o.stars>=4)ways.push('stars')
 if((o.enhance??0)>=4)ways.push('enhancement')
 if(o.spirit>=225)ways.push('warmth') // the existing third spirit level; no invented timer
 return ways
}

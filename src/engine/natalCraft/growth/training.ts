import { MAX_ITEM_STARS } from '../../../data/gacha'
import type { GameState } from '../../../types/game'
import type { Original23 } from '../lifetime/types'

export const MAX_ENHANCE_LEVEL = 200

export function enhanceCapFor(
 o: Pick<Original23, 'stars'>,
 s: Pick<GameState, 'realmIndex' | 'ascensionCount'>,
): number {
 const stars = Math.max(1, Math.min(MAX_ITEM_STARS, o.stars))
 if (stars < MAX_ITEM_STARS) return stars * 20
 if (s.realmIndex >= 7 || s.ascensionCount > 0) return 200
 if (s.realmIndex >= 5) return 150
 return 100
}

export function enhanceStepDelta(next: number): number {
 if (next <= 0) return 0
 if (next <= 5) return 0.018
 if (next <= 20) return 0.008
 if (next <= 40) return 0.006
 if (next <= 60) return 0.005
 if (next <= 80) return 0.004
 if (next <= 100) return 0.0035
 if (next <= 150) return 0.0024
 return 0.002
}

export function enhanceBonusFor(level: number): number {
 const lv = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(level)))
 let sum = 0
 const seg = (lo: number, hi: number, rate: number) => {
  if (lv > lo) sum += (Math.min(lv, hi) - lo) * rate
 }
 seg(0, 5, 0.018)
 seg(5, 20, 0.008)
 seg(20, 40, 0.006)
 seg(40, 60, 0.005)
 seg(60, 80, 0.004)
 seg(80, 100, 0.0035)
 seg(100, 150, 0.0024)
 seg(150, 200, 0.002)
 return Number(sum.toFixed(6))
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
  else if (next <= 20) stones = 60 + (next - 5) * 20
  else if (next <= 40) stones = 360 + (next - 20) * 60
  else if (next <= 60) stones = 1560 + (next - 40) * 180
  else if (next <= 80) stones = 5160 + (next - 60) * 520
  else if (next <= 100) stones = 15560 + (next - 80) * 1400
  else if (next <= 150) stones = 43560 + (next - 100) * 3200
  else stones = 203560 + (next - 150) * 7500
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

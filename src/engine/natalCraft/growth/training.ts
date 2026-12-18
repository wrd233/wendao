import type { Original23 } from '../lifetime/types'

export function smithPrice24(method:'plain'|'field'|'directed'){
 return {stones:method==='plain'?12:method==='field'?40:80,units:method==='directed'?2:1}
}


/** Cost to attain the new level, not cumulative; no affordability or grant authority. */
export function trainingPrice24(kind:'enhance'|'star'|'refine'|'quality',next:number) {
 switch(kind){
 case 'enhance':return {stones:12*next,essence:0}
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

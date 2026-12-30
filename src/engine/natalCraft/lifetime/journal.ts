import type { GameState } from '../../../types/game'
import type { Original23 } from './types'

const kinds = ['acquire','win','kill','bind','forge','lend','return','gift','reunion','redeem'] as const
type Kind = typeof kinds[number]
export type Memory24 = [kind:Kind, life:number, epoch:number, evidence:string]
export const JOURNAL_LIMIT24 = 12
const fixed = (kind:Kind) => kind==='acquire' || kind==='win' || kind==='kill' || kind==='bind'

/** Called on the isolated transaction's original, never its public view. First proven
 * acquisition, victory and oath are pinned. Later moves share a short rolling history;
 * rights and ritual witnesses live elsewhere and are never evicted with these summaries. */
export function rememberOriginal24(o:Original23,s:GameState,kind:Kind,evidence:string) {
  const rows=o.journal??=[]
  if(fixed(kind)&&rows.some(r=>r[0]===kind))return
  if(rows.length===JOURNAL_LIMIT24)rows.splice(rows.findIndex(r=>!fixed(r[0])),1)
  rows.push([kind,s.reincarnationCount+1,s.ascensionCount,evidence])
}

export function validJournal24(o:Original23,s:GameState) {
  const j=o.journal
  if(j===undefined)return true
  if(!Array.isArray(j)||j.length>JOURNAL_LIMIT24)return false
  return j.every((r,i)=>Array.isArray(r)&&r.length===4&&kinds.includes(r[0])&&
    Number.isSafeInteger(r[1])&&r[1]>0&&r[1]<=s.reincarnationCount+1&&
    Number.isSafeInteger(r[2])&&r[2]>=0&&r[2]<=s.ascensionCount&&
    (!i||j[i-1][1]<=r[1]&&j[i-1][2]<=r[2])&&
    typeof r[3]==='string'&&r[3].length>0&&r[3].length<=256&&!/[\u0000-\u001f]/.test(r[3])&&
    (r[0]!=='win'||o.used>0&&/^tower:[1-9]\d*$/.test(r[3]))&&
    (r[0]!=='kill'||o.used>0&&/^tower:[1-9]\d*:[1-9]\d*:\d+$/.test(r[3]))&&
    (r[0]!=='bind'||o.bonded===true)&&
    (!fixed(r[0])||j.findIndex(v=>v[0]===r[0])===i))
}

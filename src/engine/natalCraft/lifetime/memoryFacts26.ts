import type { GameState } from '../../../types/game'
import type { Original23 } from './types'

const integer=(n:unknown,lo:number,hi=Number.MAX_SAFE_INTEGER):n is number=>
  typeof n==='number'&&Number.isSafeInteger(n)&&n>=lo&&n<=hi
const positive=(n:number)=>Number.isFinite(n)&&n>0
const object=(value:unknown)=>!!value&&typeof value==='object'&&!Array.isArray(value)

/** A save is not an external attestation. Validate bounded proof shape and
 * known internal links; only native accepted settlement generates a witness. */
export function validMemory26(o:Original23,s:GameState) {
  const m=o.memory26
  if(m===undefined)return true
  if(!object(m)||Object.keys(m).some(k=>!['rescue','forge','lightning','ascent','parting'].includes(k)))return false
  if(Object.values(m).some(v=>!object(v)||!integer(v.life,1,s.reincarnationCount+1)||!integer(v.epoch,0,s.ascensionCount)))return false
  const r=m.rescue
  return (!r||(r.kind==='shot'||r.kind==='hazard')&&integer(r.floor,1,10000)&&integer(r.tick,1,14400)&&integer(r.enemy,0)&&
    positive(r.hp)&&Number.isFinite(r.shield)&&r.shield>=0&&positive(r.incoming)&&Math.round((r.incoming-r.hp-r.shield)*1e4)>=0&&positive(r.wouldDebit)&&r.wouldDebit<=r.hp&&Math.round((r.hp-r.wouldDebit)*1e4)===0&&
    typeof r.originId==='string'&&r.originId.length<=150&&r.originId!==o.id&&
    o.study26?.lessons.some(x=>x.key==='mirror-turn'&&x.originId===r.originId&&x.life<=r.life&&x.epoch<=r.epoch))&&
    (!m.forge||typeof m.forge.terms==='string'&&m.forge.terms.length>0&&m.forge.terms.length<=160)&&
    (!m.lightning||o.scars.some(x=>x.id===m.lightning!.rite))&&
    (!m.ascent||m.ascent.toEpoch===m.ascent.epoch+1&&m.ascent.toEpoch<=s.ascensionCount)&&
    (!m.parting||m.parting.kind==='projection'||m.parting.kind==='lost')
}

import type { GameState } from '../../../types/game'
import type { Original23 } from './types'

type Moment26 = {life:number;epoch:number}
export interface RescueWitness26 {
  objectId:string;originId:string;tick:number;enemy:number;hp:number;shield:number;incoming:number;wouldDebit:number;kind:'hazard'|'shot'
}
export interface Memory26 {
  rescue?: Moment26 & Omit<RescueWitness26,'objectId'> & {floor:number}
  forge?: Moment26 & {terms:string}
  lightning?: Moment26 & {rite:string}
  ascent?: Moment26 & {toEpoch:number}
  parting?: Moment26 & {kind:'projection'|'lost'}
}
type Entries26 = {[K in keyof Memory26]-?:Omit<NonNullable<Memory26[K]>,keyof Moment26>}

/** First real event of each type. These facts do not grant a buff or any right. */
export function noteMemory26<K extends keyof Memory26>(o:Original23,s:GameState,kind:K,value:Entries26[K]) {
  const m=o.memory26??={}
  if(m[kind]===undefined) m[kind]={life:s.reincarnationCount+1,epoch:s.ascensionCount,...value} as NonNullable<Memory26[K]>
}

import type { EquipmentSlot } from '../../../data/gearSets'
import type { GameState } from '../../../types/game'
import type { Trail28 } from './trail28'
import type { Memory24 } from './journal'
import type { Memory26 } from './memory26'
import type { Shape } from '../combat/shaping'
import type { StudyMemory26 } from '../research/fitted26'

export type Rite23 = 'breakthrough'|'refinery'|'ascension'
export interface Scar23 {id:string;kind:Rite23;target:string;life:number;choice:'open'|'later'|'declined'|'taken';undo?:number}
export interface Original23 {
 trail28?:Trail28; aspect27?:1|2; study26?:StudyMemory26;
 id:string;species:string;owner:string;holder:string|null;phase:'body'|'replica'|'projection'|'absent';
 source:string; innate:string;form:string;name?:string;locked?:true;bonded?:true; used:number;stars:number;refine:number;spirit:number;forge:number;
 enhance?:number;quality?:number; inscription?:GameState['relicInscriptions'][string]; affixes?:GameState['relicAffixes'][string]; lockedAffix?:0|1;
 swordSpirit?:GameState['boundSwordSpirits'][string];scars:Scar23[];
 /** Completed rites after the last available choice. Counts and first/last
  * native witness per kind; never spendable sources, never installed. */
 afterNinth?:Partial<Record<Rite23,[number,string,string]>>;
 memory26?:Memory26;
 guardedNine?:true; journal?:Memory24[]; installed?:{shape:Shape;sources:string[]}; carryWitness?:true;
}
export interface VaultSeal28 {original:Original23;life:number;epoch:number}
export interface Lifetime23 {v:1;seq:number;rites:number;rev:number;items:Original23[];
 /** One optional reversible receiving seat, never an extra equipped/earned/carried body. */
 custody28?:(VaultSeal28 & {second?:VaultSeal28});
 /** No pre-granted space: only the exact two earned original receipts can execute this consent. */
 pledge28?:{id:string;first:string;rev:number;seq:number;floor:number;keys:[string,string]};
 /** Explicit, one-object permission to retire recorded investment; never currency or an auto-disposal list. */
 retire28?:{id:string;rev:number;life:number;epoch:number};
 worldSeed27?:number; unassignedNine?:string[]; epochOriginal?:string; awardReceipts?:string[]; legacyRefine?:Record<string,number>; legacyRank?:Record<string,[number,number]>; legacyStars?:Record<string,number>; focus?:Record<string,string>; carry?:Record<string,string>; smith?:{seed:number;n:number;armor27?:[number,number];species?:string;target?:string;misses?:number};
 slots:Partial<Record<EquipmentSlot,string>>;contract:string|null;methods:string[]}
export interface Witness23 {id:string;kind:Rite23;target:string;life:number;objects:string[];seq:number}

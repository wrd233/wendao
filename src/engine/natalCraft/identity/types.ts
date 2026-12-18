// Sidecar experiment. These are NOT properties of a V21 save.
export type RiteKind = 'breakthrough' | 'refinery' | 'ascension';
export type Policy = 'archive' | 'life-vow';
export interface Header {
  format: 'wendao.natal.identity/1'; scope: string; hero: string; policy: Policy;
  firstV21Reincarnation: number; firstV21Ascension: number;
  // A one-time allocation from the supplied laboratory copy, never a game award.
  stones: number; essence: number;
}
export interface Original {
  id: string; species: string; name: string; form: string; owner: string; holder: string | null;
  /** Set only by the adapter after finding this exact body in the production original table. */
  verifiedOriginal?: string;
  anchor: string; from: 'observed-now' | 'acquisition' | 'starter' | 'restored-body';
  phase: 'body' | 'projection' | 'absent'; contract: string | null;
}
export interface Rite {
  id: string; kind: RiteKind; person: string; life: number; object: string | null;
  target: string; count: number; edge: string; start: string; cursor: string; strike: number; continuous: boolean;
}
export type Choice = 'open' | 'later' | 'declined' | 'taken' | 'lapsed';
export interface Scar {
  rite: string; kind: RiteKind; target: string; object: string; witness: string; life: number;
  choice: Choice; lastDecisionAt: number | null;
}
export interface Ruling { id: string; kind: RiteKind; life: number; object: string | null; person: string;
  result: 'success' | 'failure' | 'interrupted'; qualified: boolean; strikes: number; }
export type Op =
  | { kind: 'take' | 'defer' | 'decline' | 'undo'; object: string; rite: string }
  | { kind: 'bind' | 'unbind'; object: string }
  | { kind: 'loan' | 'gift'; object: string; to: string }
  | { kind: 'return'; object: string }
  | { kind: 'reshape'; object: string; form: 'crucible' | 'original' }
  | { kind: 'life'; carry: string[] }
  | { kind: 'rename'; object: string; name: string };
export interface AdvanceEvent {
  t: 'move'; id: string; before: string; after: string; strike: number; present: boolean;
}
export type Event =
  | { t: 'object'; original: Original }
  | { t: 'veil'; object: string; witness: string }
  | { t: 'body'; object: string; witness: string; newId?: string }
  | { t: 'practice'; person: string; method: string; source: string }
  | { t: 'start'; rite: Rite }
  | AdvanceEvent
  | { t: 'end'; id: string; before: string; result: Ruling['result']; strikes: number; present: boolean }
  | { t: 'choice'; who: string; key: string; op: Op };
export interface Ledger {
  header: Header; life: number; budget: {stones:number; essence:number};
  objects: Original[]; evidence: Scar[]; completed: Ruling[]; active: Rite | null;
  methods: {person:string; method:string; source:string}[]; journal: Event[];
}
export interface Quote {
  scope: string; who: string; key: string; op: Op; before: string; allowed: boolean;
  reasons: string[]; loses: string[]; gains: string[]; stones: number; essence: number;
  involved: {objectId:string;speciesId:string;name:string;form:string;owner:string;holder:string|null;contract:string|null;
    scars:string[];incorporated:string[];outstanding:string[]}[];
}
export type Update = {ok:true; ledger:Ledger; duplicate?:true} | {ok:false; ledger:Ledger; reason:string};

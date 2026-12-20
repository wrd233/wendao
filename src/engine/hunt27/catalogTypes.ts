/** A resource map, not a grant. Probability always conditions on completing the named action,
 * not on a player's chance of winning. Null means the indicated condition cannot yet be priced. */
export type OfferState27 = 'available'|'opportunity'|'closed'|'paid'|'recoverable'|'held'|'unproven'|'rumour';
export interface RelicRoute27 {
  channel:string; action:string; stage:string; state:OfferState27;
  probability:number|null; basis:string; limit:string; destination:string;
  floor?:number; enemy?:string; gate?:Readonly<Record<string,unknown>>; cost?:Readonly<Record<string,number>>;
}
export interface CatalogContext27 {
  /** Required to quote an expiring oddity. An absent clock never assumes it is still for sale. */
  nowMs?:number;
}

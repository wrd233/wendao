// Scene-only optional consumer. Do not import from save state, boot or the application shell.
// Identity validation is the live registry; this module does not duplicate its 569 item rows.
import { getItemIdentity, getMarketItemIdentity, type ItemRef } from '../../engine/itemCatalog';
import { getItemArtInfo, loadItemArt } from '../itemArt';

const newUrls = import.meta.glob<string>('../../assets/v8-22b-natal/{regular,micro}/*.svg', {
  query: '?url&no-inline', import: 'default'
});
type Layer = 'regular' | 'micro';
const files = new Map<string, () => Promise<string>>();
for (const [path, load] of Object.entries(newUrls)) {
  const parts = path.split('/');
  files.set(parts.at(-2) + '/' + parts.at(-1)!.slice(0,-4), load);
}
const oldCategory = new Set(['herb','pill','technique','seed','blueprint','codex']);
const newCategory = new Set(['star-core','spirit-fire','scroll','curio']);
export type NatalArtUse = 'individual' | 'compact' | 'category' | 'sold-entity' | 'queued-choice' | 'experimental';
export type ArtBasis = 'authored' | 'legacy' | 'missing';
export interface NatalPlate {
  readonly item: Readonly<ItemRef> | null;
  readonly identity: string;
  readonly displayPx: number;
  readonly family: NatalArtUse;
  readonly basis: ArtBasis;
  readonly layer: Layer | 'legacy' | null;
  /** Logical id, never concatenated with user input to construct a network pathname. */
  readonly plate: string | null;
  readonly oldArtKey: string | null;
  readonly sourceItem: Readonly<ItemRef> | null;
  readonly reason: 'direct' | 'small-portrait' | 'codex-record' | 'shared-category' | 'actual-shop-receipt' |
    'choice-not-content' | 'no-file' | 'study-only';
}
const validSize = (n: number) => Number.isFinite(n) && n > 0;
const isRef = (r: ItemRef) => r != null && typeof r.kind === 'string' && typeof r.id === 'string';
const asRef = (r: ItemRef): ItemRef => ({kind:r.kind,id:r.id});
function named(name: string, legacy: string | null, size: number): Pick<NatalPlate,'basis'|'layer'|'plate'> {
  const layer: Layer = size <= 24 ? 'micro' : 'regular';
  if (files.has(layer+'/'+name)) return {basis:'authored',layer,plate:name};
  if (legacy && getItemArtInfo(legacy,size)) return {basis:'legacy',layer:'legacy',plate:legacy};
  return {basis:'missing',layer:null,plate:null};
}
function meta(ref: ItemRef | null, identity: string, size: number, name: string, old: string | null, family: NatalArtUse,
  reason: NatalPlate['reason'], sourceItem: ItemRef | null=ref): NatalPlate {
  const found=named(name,old,size);
  return {item:ref?asRef(ref):null,identity,displayPx:size,family,oldArtKey:old,sourceItem:sourceItem?asRef(sourceItem):null,
    reason:found.basis==='missing'?'no-file':reason,...found};
}
/** Direct old manifest compatibility (49 portraits, 9 resource marks, 6 category marks).
  Also resolves four new category marks. Never treats an arbitrary category as an entity. */
export function getNatalPlateByArtKey(artKey: string | null, displayPx: number): NatalPlate | null {
  if (!validSize(displayPx) || typeof artKey!=='string') return null;
  const [kind,id,...rest]=artKey.split(':');
  if (!id||rest.length) return null;
  if (kind==='category' && (oldCategory.has(id)||newCategory.has(id)))
    return meta(null,artKey,displayPx,'category--'+id,oldCategory.has(id)?artKey:null,'category','shared-category');
  if (kind!=='relic'&&kind!=='resource') return null;
  // Prefix alone is never a valid file handle; only true item ids survive lookup.
  return getNatalPlate({kind,id},displayPx);
}
/** Metadata-only, deterministic, no decoding, no fetch, no wallet/queue/equip side effects.
  Offers display their *actual* receipt, or a choice chest when the specific content is not known. */
export function getNatalPlate(ref: ItemRef, displayPx: number): NatalPlate | null {
  if (!validSize(displayPx)||!isRef(ref)) return null;
  const obj=getItemIdentity(ref.kind,ref.id); if(!obj) return null;
  const ident=obj.kind+':'+obj.id;
  if (obj.kind==='offer') {
    const sale=getMarketItemIdentity(obj.id);
    if (!sale) return null;
    const target=sale.receipt?asRef(sale.receipt):sale.queuesChoice?{kind:'resource' as const,id:'pendingCuratedPicks'}:null;
    const plate=target?getNatalPlate(target,displayPx):null;
    if (!plate) return meta(obj,ident,displayPx,'',null,'category','no-file',null);
    return {...plate,item:asRef(obj),identity:ident,oldArtKey:obj.artKey,sourceItem:target,
      family:sale.queuesChoice?'queued-choice':'sold-entity',reason:sale.queuesChoice?'choice-not-content':'actual-shop-receipt'};
  }
  const key=obj.kind+'--'+obj.id;
  if (files.has('regular/'+key)||obj.kind==='relic')
    return meta(obj,ident,displayPx,key,obj.artKey,obj.kind==='relic'&&displayPx<48?'compact':'individual',
      obj.kind==='relic'&&displayPx<48?'small-portrait':'direct');
  return meta(obj,ident,displayPx,'category--'+obj.kind,obj.artKey,'category',
    obj.kind==='codex'?'codex-record':'shared-category');
}
export const STUDY_PLATES = ['bamboo-plain','bamboo-scars','bamboo-return','bamboo-deep','mirror-plain','mirror-return'] as const;
export type StudyPlate = typeof STUDY_PLATES[number];
/** The experiment supplies the chosen state; never convert a storm count into an art state.
  These purpose-cut small studies do not claim to be large detail illustrations. */
export function getStudyPlate(stage: StudyPlate, displayPx: number): NatalPlate|null {
  return validSize(displayPx)&&displayPx<=192&&STUDY_PLATES.includes(stage)
    ? meta(null,'study:'+stage,displayPx,'study--'+stage,null,'experimental','study-only'):null;
}
/** Load an address only. The consumer decides when to place it in an image element. */
export async function loadNatalPlate(p: NatalPlate | null): Promise<string | null> {
  if (!p || !validSize(p.displayPx) || !p.plate) return null;
  if (p.basis==='legacy'&&p.layer==='legacy') return (await loadItemArt(p.plate,p.displayPx))?.url??null;
  return p.basis==='authored' ? (await files.get(p.layer+'/'+p.plate)?.())??null : null;
}

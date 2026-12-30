// Import only after the gear / inventory / receipt view opens. The catalogue is authoritative.
// This adapter supplies image metadata, not eligibility, player copy or a second ownership store.
import { getItemIdentity, getMarketItemIdentity, type ItemRef, type ItemIdentity } from '../../../engine/itemCatalog'
import type { Original23 } from '../../../engine/natalCraft/lifetime/types'
import { getNatalPlate, loadNatalPlate, type NatalPlate } from '../art'
const urls=import.meta.glob<string>('../../../assets/v8-23b-relics/{micro,regular}/*.svg',{query:'?url&no-inline',import:'default'})
const book=new Map(Object.entries(urls).map(([key,load])=>[key.split('/').slice(-2).join('/').slice(0,-4),load]))
const options=new Set(['ordinary','stout','swift','storm-knot','twin'])
const objectShapes: Readonly<Record<string,string>>={relic_shennian_mask:'face-mask',relic_jiuxiao_armor:'lamellar-cuirass',relic_danhuo_robe:'split-sleeve-robe',relic_wooden_sword:'bamboo-blade',relic_iron_cleaver:'heavy-cleaver',relic_silk_sword:'ribbon-blade',relic_water_mirror:'hand-mirror',relic_venom_gourd:'calabash',relic_earth_seal:'seal'}
const preserveDetailed=new Set(['relic--relic_shennian_mask','relic--relic_jiuxiao_armor','relic--relic_danhuo_robe'])
// Existing resource names absent from the 22B art catalogue. These are not new item IDs.
const names: Readonly<Record<string,string>> = {starCoreShards:'星核碎片',reforgeStones:'洗练石',immortalSource:'仙源',daoFruits:'道果',
 fragments:'巡天道印碎片',memoirs:'游历见闻',faith:'香火',bossBreakStacks:'破阵剑意',arenaPrestige:'永久威望',pillRefinedEssence:'炼化丹药累计值'}
export type BodyLook23=Readonly<Pick<Original23,'id'|'species'|'form'|'innate'|'phase'|'name'>>
export interface LifetimePlate23 {
 ref:ItemRef; source:ItemRef|null; originalId:string|null; fullName:string; personalName:string|null; nativeSlot:ItemIdentity['slot'];
 kind:ItemRef['kind']; visualClass:string; rareMark:'twin-node'|null; family:NatalPlate['family']; sheet:'23-optical'|'22-or-older'; layer:string; glyph:string; innate:string|null;
 /** Consumers must show true name on irreversible actions, paired copies and compact rows. */
 nameRequired:boolean; shortNameNeeded:boolean; kindQualifier:boolean; minRecommendedPx:number;
 unresolvedAppearance:boolean; baseline:NatalPlate;
}
const good=(px:number)=>Number.isFinite(px)&&px>0
function from(ref:ItemRef,px:number,item:BodyLook23|null):LifetimePlate23|null{
 if(!ref||!good(px))return null
 const known=getItemIdentity(ref.kind,ref.id),old=getNatalPlate(ref,px)
 if(!known||!old?.plate)return null
 let source:ItemRef|null=ref
 if(ref.kind==='offer') {const sale=getMarketItemIdentity(ref.id); source=sale?.receipt??(sale?.queuesChoice?{kind:'resource',id:'pendingCuratedPicks'}:null)}
 const src=source&&getItemIdentity(source.kind,source.id),layer=px<=24?'micro':'regular'
 const validBody=item&&source?.kind==='relic'&&item.species===source.id&&item.form===item.species&&item.phase==='body'
 const trait=validBody&&item.innate!=='ordinary'?item.innate:null
 let key=source?source.kind+'--'+source.id:''
 if(source?.id==='relic_wooden_sword'&&validBody&&options.has(item.innate))key='trait--bamboo-'+item.innate
 const own=book.has(layer+'/'+key)&&!(px>=48&&preserveDetailed.has(key))
 return {ref:{kind:ref.kind,id:ref.id},source:source&&{kind:source.kind,id:source.id},originalId:item?.id??null,fullName:known.name??names[known.id]??known.id,
  personalName:item?.name??null,nativeSlot:src?.slot??null,kind:known.kind,visualClass:(src?.kind==='relic'&&objectShapes[src.id])||old.family,rareMark:validBody&&item.species==='relic_wooden_sword'&&trait==='twin'?'twin-node':null,family:old.family,sheet:own?'23-optical':'22-or-older',
  layer:own?layer:old.layer!,glyph:own?key:old.plate,innate:trait,
  nameRequired:px<48||!!item||old.family==='category'||old.family==='queued-choice',shortNameNeeded:px<48,kindQualifier:ref.kind==='seed'||ref.kind==='herb'||ref.kind==='offer',
  minRecommendedPx:(known.kind==='relic'||!!trait)?32:24,unresolvedAppearance:!!item&&(!validBody||!!trait&&!own),baseline:old}
}
/** Catalogue card (including pending items); never implies an item was received, worn, or has a trait. */
export const getLifetimeItemPlate=(ref:ItemRef,displayPx:number)=>from(ref,displayPx,null)
/** Takes one original returned by the formal inventory. Never derive a knot, maturation or charge from the species/name/count. */
export const getOriginalPlate=(item:BodyLook23,displayPx:number)=>item?.id?from({kind:'relic',id:item.species},displayPx,item):null
export async function loadLifetimePlate(p:LifetimePlate23|null):Promise<string|null>{
 if(!p)return null
 if(p.sheet==='23-optical')return await book.get(p.layer+'/'+p.glyph)?.()??null
 return loadNatalPlate(p.baseline)
}
/** Independent study only: physical mature long-spring wood, not a rule that nine marks force this visual. */
export async function loadMatureBambooStudy(displayPx:number):Promise<string|null>{
 if(!good(displayPx)||displayPx>192)return null
 return await book.get((displayPx<=24?'micro':'regular')+'/study--bamboo-spring')?.()??null
}

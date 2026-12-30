import { RELICS, RELIC_MAP } from '../../data/relicsAndTechniques';
import { immortalTalentRank } from '../../data/ascension';
import { ABYSS_START } from '../../data/abyss';
import type { GameState } from '../../types/game';
import { openInkFloor, towerRegion } from '../towerFusion';
import { readTowerItemSource } from '../battleRewards/towerSources';
import { excludedTowerRelics, eligibleMissedFourth, towerRelicFloor } from '../battleRewards/tower';
import { readHuntCapacity27, readRecovery27 } from '../battleRewards/recovery27';
import { awardOrigin23 } from '../battleRewards/origin23';
import { awardKey23 } from '../equipmentCollection';
import type { RelicRoute27 } from './catalogTypes';

// A frontier receipt alone may be for the ordinary 23rd-layer gourd. Neither
// the hall check mark nor the current private lot can identify an early item.
// Only an actual original of this species, or its named redemption journal,
// can identify which entry was paid. The frozen legacy event key is also read.
function hallWitness27(s:GameState,k:string) {
  const key=awardKey23(awardOrigin23(s,'tower','23','frontier'))!;
  const legacy='tower:23:'+s.reincarnationCount+'/'+s.ascensionCount+'/';
  const sameEvent=(e:string)=>e===key||e.startsWith(key+':')&&/^\d+$/.test(e.slice(key.length+1))||
    e.startsWith(legacy)&&/^\d+\/23\/frontier(?::\d+)?$/.test(e.slice(legacy.length));
  return s.relicLifetime?.items.find(o=>o.species===k&&(sameEvent(o.source)||o.journal?.some(([kind,life,epoch,evidence])=>
    (kind==='acquire'||kind==='redeem')&&life===s.reincarnationCount+1&&epoch===s.ascensionCount&&sameEvent(evidence))));
}

export function towerCatalog27(s:GameState,k:string) {
  const r=RELIC_MAP[k], rules=readTowerItemSource('relic',k)!.tower!, floor=rules.exactFirstFrontier;
  const held=excludedTowerRelics(s), status=floor===null?null:readRecovery27(s,floor,k);
  const capacities=new Map<number,ReturnType<typeof readHuntCapacity27>>();
  const capacityFor=(f:number)=>{
    const cached=capacities.get(f);if(cached)return cached;
    const actual=readHuntCapacity27(s,f);capacities.set(f,actual);return actual;
  };
  function withCapacity(row:RelicRoute27,f:number,ready:boolean):RelicRoute27 {
    if(!ready)return row;
    const capacity=capacityFor(f),gate={...row.gate,capacity,capacityFloor:f};
    return capacity.canAccept?{...row,gate}:{...row,state:'closed',probability:0,
      basis:capacity.reserved?'cannot reserve the complete victory parcel including a possible additional original':
        'the complete victory parcel will not fit; no partial grant is allowed',
      gate:{...gate,blocked:'original-capacity'}};
  }
  const rows:RelicRoute27[]=[];
  const needsRoom=status?.status==='frontier'||status?.status==='recoverable';
  const datedActionFloor=floor===4&&status?.status==='recoverable'?5:floor;
  const recovery=status?{...status,capacity:needsRoom&&datedActionFloor!==null?capacityFor(datedActionFloor):null}:null;
  if(floor!==null&&status&&datedActionFloor!==null) {
    const state=status.status;
    const stage=r.upperRealm?'ascended; actual upper tower rank and frontier':'combat open; true frontier or proved missed first';
    rows.push(withCapacity({channel:'dated',action:'settleInk',floor,enemy:towerRegion(floor).enemy,stage,
      state:state==='frontier'?'available':state==='not-source'?'closed':state,probability:needsRoom?1:0,
      basis:'verified winning encounter, eligible both at entry and settlement, save succeeds',
      limit:'one eligible issue in this life; independent hall/king/carry and object witnesses, not best floor alone',
      destination:'tower original, or same ID for a proved pending carry',gate:{status:state}},datedActionFloor,needsRoom));
  }
  if(rules.advanceHall!==null) {
    const n=RELICS.filter(x=>!x.upperRealm&&x.dropWave!==undefined&&x.dropWave<=23&&(towerRelicFloor(x.id)??0)>23).length;
    const opened=s.clearedSpecialFloors.includes(23),o=hallWitness27(s,k);
    const can=!o&&!opened&&s.bestTowerWave===22&&openInkFloor(s,23)&&!held.has(k);
    const ambiguous=s.lives?.finds?.[k]?.floor===23||opened&&s.historicalRelics.includes(k);
    rows.push(withCapacity({channel:'hall-advance',action:'settleInk',floor:23,enemy:towerRegion(23).enemy,stage:'23rd frontier',
      state:o?'paid':can?'opportunity':ambiguous?'unproven':'closed',probability:can?null:0,
      basis:o?'same species and current-life/epoch frontier origin or named redemption':
        ambiguous?'prior history or legacy find cannot identify this life’s early award':
          'fixed private seeded lot; opening, crossing, or a shared receipt does not prove payment to this species',
      limit:'one previously unopened hall; eligible lot advances, never duplicates its dated reward',
      destination:'tower original or redeemed carry',gate:{eligibleLots:n,nominalGate:.25,...(o&&{objectId:o.id})}},23,can));
  }
  if(k==='relic_silk_sword') {
    const ready=eligibleMissedFourth(s)&&openInkFloor(s,5);
    rows.push(withCapacity({channel:'old-fourth',action:'settleInk',floor:5,enemy:towerRegion(5).enemy,stage:'first native fifth king after crossing four',
      state:ready?'available':s.towerInk.conquered.includes(5)?'paid':'closed',probability:ready?1:0,basis:'old native fifth-door compensation guard',
      limit:'original missed-fourth receipt and original fourth witnesses; never pays both',destination:'silk original/old entitlement'},5,ready));
  }
  if(k==='relic_iron_cleaver'){
    const can=openInkFloor(s,5)&&!s.towerManualFirstClears.includes(5)&&!held.has(k)&&
      (!s.lives?.finds?.[k]||s.phantomRelicIds.includes(k));
    const invited=s.towerInk.requested===5&&s.towerInk.trusted===5;
    rows.push(withCapacity({channel:'manual-king',action:'settleInk',floor:5,enemy:towerRegion(5).enemy,stage:'first manual fifth king',
      state:can?'available':held.has(k)?'held':'closed',probability:can?1:0,basis:'real fifth king callback before frontier',
      limit:'first manual fifth, guards existing find and holding',destination:'king original or redeemed carry'},5,can));
    rows.push({channel:'entrusted-king',action:'advanceTowerAuto',floor:5,enemy:towerRegion(5).enemy,stage:'first eligible entrusted fifth; fee and breakthrough proof',
      state:invited&&!held.has(k)?'opportunity':'closed',probability:invited&&!held.has(k)?null:0,basis:'requested/trusted are necessary, not sufficient: crossing, costs and successful fresh proof required',
      limit:'only genuine entrusted auto crossing; no ordinary offline backfill',destination:'fifth entrusted original',gate:{invited}});
  }
  if(r.sweepMinWave!==undefined){
    const imprint=Math.min(s.imprintedSweepWave,s.bestTowerWave);
    const eligible=imprint>=r.sweepMinWave&&(!r.upperRealm||s.ascensionCount>0)&&!held.has(k);
    rows.push({channel:'sweep',action:'resumeCultivation / tick',stage:'imprinted sweep at or above minimum',floor:r.sweepMinWave,
      state:held.has(k)?'held':eligible?'opportunity':'closed',probability:eligible?null:0,
      basis:'next award depends on public serial, accumulation, retreat yield, shared drop window and upper pool; no single per-floor success rate',
      limit:'at most one original per shared reference window; saturated pity can pay remnants, not this species',
      destination:'sweep original or redeemed carry; otherwise no target',gate:{imprint,serial:s.sweepSerial,pity:s.sweepRelicPity}});
    if(r.upperRealm){
      const f=s.bestTowerWave+1;
      // Source order matters. Dated first awards at the same floor are reserved before
      // the abyss lot. All abyss floors exclude the old mortal hall lottery.
      const candidates=RELICS.filter(x=>x.upperRealm&&x.sweepMinWave!==undefined&&x.sweepMinWave<=f&&
        !held.has(x.id)&&towerRelicFloor(x.id)!==f);
      const can=!!s.ascensionCount&&f>=ABYSS_START&&f%5===0&&openInkFloor(s,f)&&candidates.some(x=>x.id===k);
      rows.push(withCapacity({channel:'upper-king',action:'settleInk',stage:'ascended upper king, positive dao essence delivered',floor:Math.ceil(Math.max(ABYSS_START,r.sweepMinWave)/5)*5,
        state:can?'opportunity':'closed',probability:can?null:0,
        basis:'conditional on current eligible frontier king with positive essence; seeded result is fixed and unpublished; gate and pool size separately reported',
        limit:'after dated items removed; consumed only on the real frontier',
        destination:'upper original or redeemed carry',gate:{next:f,eligible:candidates.length,nominalGate:Math.min(.92,.15+.08*immortalTalentRank(s,'treasure_luck'))}},f,can));
    }
  }
  return {rows,recovery};
}

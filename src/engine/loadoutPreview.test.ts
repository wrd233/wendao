import { afterEach, describe, expect, it, vi } from 'vitest';
import vectors from '../../docs/development/V8-21B/fixtures/natal-probe.json';
import { EQUIPMENT_SLOTS } from '../data/gearSets';
import { RELICS } from '../data/relicsAndTechniques';
import { useGameStore } from '../store/useGameStore';
import type { GameState } from '../types/game';
import { activeArenaPacts, applyArenaPacts, duelPlayerStats } from './arenaRules';
import { setBattleActive } from './combat/battleActivity';
import { CURATED_OPTION_MAP, resolveCuratedPick } from './curatedPickEngine';
import { collectRelics } from './equipmentCollection';
import { setNatalWeapon, upgradeNatalWeapon } from './gearDepthEngine';
import { equipRelicSlot } from './gearSetEngine';
import { compareLootLoadouts, equipDecision, previewLoadout, type LoadoutContext, type RelicTarget } from './loadoutPreview';
import { readLootReceipt } from './lootReceipt';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { autoHordeSetup, makeHordeSetup } from './towerFusion';

const wood = 'relic_wooden_sword', silk = 'relic_silk_sword', cleaver = 'relic_iron_cleaver';
const robe = 'relic_qingming_robe', frost = 'relic_cloud_sword', box = 'relic_thunder_box';
const plan = {form: 'sword', stance: 'A', auto: true} as const;
const ctx: LoadoutContext = {floor: 10, plan, saveEpoch: 7, arena: {masterId: 'lu_qingsong'}};
const start = (realmIndex = 2, ids: string[] = []): GameState => {
  const s = createInitialState(vectors.initialTime);
  return { ...s, realmIndex, bestTowerWave: 10, unlockedSystems: [...new Set([...s.unlockedSystems, 'combat' as const])],
    ...collectRelics(s, ids) };
};
const owned = (id: string): RelicTarget => ({kind:'owned', id});
const ready = (s: GameState, target: RelicTarget, context = ctx) => {
  const p = previewLoadout(s,target,context);
  if (p.status !== 'ready') throw new Error(p.reason);
  return p;
};
const swap = (s: GameState, id: string): GameState => {
  const patch = equipRelicSlot(s,'weapon',id);
  if (!patch) throw new Error(id);
  return { ...s, ...patch };
};
const orig = useGameStore.getState();
afterEach(() => { vi.restoreAllMocks(); useGameStore.setState(orig,true); });

describe('opening provenance', () => {
  it.each(vectors.vectors)('reproduces reference: $label', v => {
    // Research input is intentionally NOT a progressed character. Do not seed
    // tower history here; advancing the actual pressure changes the answer.
    const s = createInitialState(vectors.initialTime);
    let state: GameState = { ...s, ...collectRelics(s,[silk]), realmIndex:vectors.realmIndex,
      spiritStones:vectors.stones, relicEssence:vectors.relicEssence, relicSpiritExp:{[wood]:v.woodExp,[silk]:v.silkExp} };
    if (v.bind) { const p = setNatalWeapon(state,wood); expect(p).not.toBeNull(); state = {...state,...p}; }
    if (v.forge) { const p = upgradeNatalWeapon(state,wood); expect(p).not.toBeNull(); state = {...state,...p}; }
    const raw = structuredClone(state);
    const {before,after,action} = ready(state,owned(wood));
    expect(Number(before.tower.player.attack.toFixed(3))).toBe(v.attack3dp);
    expect(before.mechanisms.split).toBe(v.split);
    expect(before.tower).toEqual(makeHordeSetup(state,plan,10));
    expect(before.tower).toEqual(after.tower);
    expect(before.natal).toMatchObject({ bound:v.bind ? wood:null, boundActive:v.bind,
      effectiveForgeTier:v.forge ? 1:0, independentOccupant:null });
    expect(before.loans).toEqual(v.silkExp === 225
      ? [{ recipient:wood, field:'spiritExp', own:100, effective:225, donorIds:[silk] }] : []);
    expect(before.arena?.stats).toEqual(applyArenaPacts('lu_qingsong',duelPlayerStats(state),[]).stats);
    expect(state.spiritStones).toBe(v.forge ? 0:1000);
    expect(state.relicEssence).toBe(v.forge ? 0:80);
    expect(action).toBeNull(); expect(state).toEqual(raw);
  });

  it('uses real donor provenance including ties; never borrows offered, phantom, replica or slotted items', () => {
    const s = start(6,[silk,cleaver,frost,box]);
    s.relicSpiritExp = {[wood]:100,[silk]:225,[cleaver]:225,[frost]:900,[box]:1200};
    s.sectTeaching = {1:{relicId:frost}};
    s.relicStars[silk] = 5; s.relicRefineLevels[silk] = 4;
    s.relicStars[cleaver] = 2; s.relicRefineLevels[cleaver] = 9; // refine without five stars is not a lender
    const {before} = ready(s,owned(wood));
    expect(before.loans).toEqual([
      {recipient:wood,field:'stars',own:1,effective:5,donorIds:[silk]},
      {recipient:wood,field:'refinement',own:0,effective:4,donorIds:[silk]},
      {recipient:wood,field:'spiritExp',own:100,effective:225,donorIds:[silk,cleaver]},
    ]);
    const sealed = {...s,phantomRelicIds:[silk],starterReplicaIds:[cleaver]};
    expect(ready(sealed,owned(wood)).before.loans).toEqual([]);
    const other = {...s,daoTiers:{gear_soul:4}};
    const two = {...other,...equipRelicSlot(other,'natal',silk)};
    const rows = ready(two,owned(wood)).before.loans;
    expect(rows.every(r => r.recipient !== silk && !r.donorIds.includes(silk))).toBe(true);
  });

  it('separates acquired training, set threshold, binding, occupancy and preferred formation', () => {
    const s = swap(start(9,[frost,robe,cleaver]),frost);
    Object.assign(s,equipRelicSlot(s,'armor',robe),{natalWeaponId:frost,weaponForgeTier:{[frost]:1}});
    const p = ready(s,owned(cleaver));
    expect(p.displaced).toBe(frost);
    expect(p.before.sets.find(x => x.id === 'qingming')).toMatchObject({two:true});
    expect(p.after.sets.find(x => x.id === 'qingming')).toMatchObject({two:false});
    expect(p.changes.lost).toContain('qingming:2');
    expect(p.changes.mechanisms.some(x=> x.key === 'bell' && x.to > x.from)).toBe(true);
    expect(p.after.sources.some(x => x.kind === 'relic' && x.id === cleaver)).toBe(true);
    expect(p.after.natal).toMatchObject({bound:frost,boundActive:false,storedForgeTier:1,effectiveForgeTier:0});
    expect(p.after.tower.form).toBe('sword');
    expect(p.after.favoredForm).toBe('blade');
    expect(p.after.alternative).toEqual(makeHordeSetup(swap(s,cleaver),{...plan,form:'blade'},10));
    expect(p.after.tower).toEqual(makeHordeSetup(swap(s,cleaver),plan,10));
  });

  it('mirrors foreground/flow/sprint and distinguishes action readiness from a bare setup', () => {
    const s = start(7,[silk]);
    s.daoTiers.alchemy_sage=2; s.battlePillSlots = ['battle_fury',null]; s.pills.battle_fury=1;
    s.towerAuto.blockedBossWave=10; s.bossBreakStacks=3;
    const carry={carryMomentum:42,carryCharge:11};
    const p=ready(s,owned(silk));
    expect(p.before.tower.pills.length).toBe(1);
    const f=ready(s,owned(silk),{...ctx,entry:{kind:'flow',carry}});
    expect(f.before.tower).toEqual(makeHordeSetup({...s,battlePillSlots:[null,null]},plan,10,undefined,carry));
    expect(f.before.tower.carryMomentum).toBe(42); expect(f.before.tower.pills).toEqual([]);
    expect(ready(s,owned(silk),{...ctx,entry:{kind:'sprint'}}).before.tower).toEqual(autoHordeSetup(s,plan,10));
    expect(ready(s,owned(silk),{...ctx,floor:400}).before.floorOpen).toBe(false);
    expect(s.pills.battle_fury).toBe(1);
  });

  it('uses arena pact normalization; never uses tower-borrowed spirit when creating arena stats', () => {
    const s = start(4,[silk]);
    s.relicSpiritExp = {[wood]:100,[silk]:225};
    const arena = {masterId:'lu_qingsong',pacts:['realm_sync','one_sword','one_sword']} as const;
    for (const played of [false,true]) {
      const state: GameState = played ? {...s,defeatedMasters:['lu_qingsong'],lifeDefeatedMasters:['lu_qingsong']} : s;
      const real = activeArenaPacts(state,arena.masterId,arena.pacts);
      const a = ready(state,owned(wood),{...ctx,arena}).before;
      expect(a.arena).toMatchObject({pacts:real,...applyArenaPacts(arena.masterId,duelPlayerStats(state),real)});
      const own = ready({...state,relicSpiritExp:{[wood]:225,[silk]:0}},owned(wood),{...ctx,arena}).before;
      expect(a.tower.player.attack).toBe(own.tower.player.attack);
      if (!played) expect(a.arena?.stats.swordDamage).not.toBe(own.arena?.stats.swordDamage);
    }
  });
});

describe('eligibility, scenes and claims', () => {
  for (const realm of [2,6]) it('enumerates 49 relics × 5 real slots against equipRelicSlot at realm '+realm, () => {
    const ids = RELICS.map(r=>r.id), state=start(realm,ids);
    state.daoTiers.gear_soul=4;
    expect(ids).toHaveLength(49);
    for (const id of ids) for (const slot of EQUIPMENT_SLOTS) {
      const real=equipRelicSlot(state,slot,id), p=previewLoadout(state,{kind:'owned',id,slot},{floor:1,plan});
      expect(p.status === 'ready', id+':'+slot).toBe(real!==null);
      if (p.status === 'ready' && real) {
        expect(p.after.tower.player).toEqual(makeHordeSetup({...state,...real},plan,1).player);
        expect(p.displaced).toBe(state.equippedBySlot[slot]);
        expect(p.action).toBeNull();
      }
    }
  }, 30_000);

  it('respects gift, lone-sword occupancy, independent early natal and legacy privileges', () => {
    const s=start(2,[silk,box,robe]);
    expect(previewLoadout(s,owned('constructor'),ctx)).toMatchObject({reason:'unknown-relic'});
    expect(previewLoadout({...s,sectTeaching:{1:{relicId:silk}}},owned(silk),ctx)).toMatchObject({reason:'disciple-held'});
    expect(previewLoadout({...s,trials:{...s.trials,activeId:'lone_sword'}},owned(box),ctx)).toMatchObject({reason:'equipment-limit'});
    expect(previewLoadout(s,owned(robe),ctx)).toMatchObject({reason:'locked-slot'});
    expect(ready({...s,trials:{...s.trials,completed:['lone_sword']}},owned(robe)).slot).toBe('armor');
    const legacy={...s,legacyV20Privileges:{natalSlot:true,fullSeals:[],sectInfusion:false}};
    expect(previewLoadout(legacy,{kind:'owned',id:silk,slot:'natal'},ctx)).toMatchObject({reason:'bound-only'});
    const p=ready({...legacy,natalWeaponId:wood},{kind:'owned',id:wood,slot:'natal'});
    expect(p.movedFrom).toBe('weapon'); expect(p.after.natal.independentOccupant).toBe(wood);
    expect(p.after.natal.slotBonus).toBe(false);
    expect(p.after.tower).toEqual(makeHordeSetup({...legacy,natalWeaponId:wood,
      ...equipRelicSlot({...legacy,natalWeaponId:wood},'natal',wood)},plan,10));
  });

  it('compares a synthetic pair through the receipt interface; recommendations are not ownership or rarity', () => {
    const b=start(2), a={...b,...collectRelics(b,[silk,cleaver])};
    const receipt=readLootReceipt(b,a,{kind:'tower',floor:6,won:true});
    const p=compareLootLoadouts(a,receipt,ctx);
    expect(p.candidates.map(c=>c.id)).toEqual([silk,cleaver]);
    expect(p.rows.map(row=>[row.firstEncounter,row.tried])).toEqual([[null,null],[null,null]]);
    expect(p.candidates.every(row=>row.preview.status === 'ready' && row.preview.displaced===wood)).toBe(true);
    const h=compareLootLoadouts(a,receipt,ctx,{[silk]:{firstEncounter:true,tried:true},[cleaver]:{firstEncounter:false,tried:false}});
    expect(h.rows[0].reason).toBe('already-tried'); expect(h.recommended?.id).toBe(cleaver);
    expect(compareLootLoadouts(a,{newRelicIds:[]},ctx)).toMatchObject({canContinue:true,recommended:null});
    expect(compareLootLoadouts({...a,phantomRelicIds:[silk]},receipt,ctx).rows[0].reason).toBe('not-restored');
    expect(compareLootLoadouts(swap(a,silk),receipt,ctx).rows[0].reason).toBe('already-worn');
    expect(compareLootLoadouts(b,receipt,ctx).rows.every(r=>r.reason==='not-owned')).toBe(true);
  });

  it('the three photographed offers retain their actual native slots at Foundation, Golden Core and Nascent Soul', () => {
    const ids = ['relic_jiuxiao_armor','relic_shennian_mask','relic_danhuo_robe'] as const;
    for (const realm of [2,4,5]) {
      const s = start(realm);
      s.pendingCuratedPick={optionIds:['relic:'+ids[0],'relic:'+ids[1],'relic:'+ids[2]]};
      for (const [i,id] of ids.entries()) {
        const optionId='relic:'+id;
        const p = previewLoadout(s,{kind:'pending',optionId},ctx);
        if (realm < (i===1 ? 5:4)) { expect(p).toMatchObject({status:'blocked',reason:'locked-slot',action:null}); continue; }
        if (p.status!=='ready') throw Error(p.reason);
        const claimed={...s,...resolveCuratedPick(s,optionId,()=>{throw Error('no later chest')})};
        const slot=i===1 ? 'ornament':'armor';
        expect(p.slot).toBe(slot);expect(p.action).toBeNull();
        expect(p.after.tower).toEqual(makeHordeSetup({...claimed,...equipRelicSlot(claimed,slot,id)},plan,10));
      }
    }
  });

  it('pending preview is a hypothetical single grant: existing and potential donors, queue and RNG are untouched', () => {
    const optionId='relic:'+frost;
    const s=start(4);
    s.pendingCuratedPick={optionIds:[optionId,'relic:'+robe,'relic:relic_shennian_mask']}; s.queuedCuratedPicks=['sword'];
    s.historicalRelics.push(frost);
    const original=structuredClone(s);
    const rand=vi.spyOn(Math,'random').mockImplementation(()=>{ throw Error('preview drew external RNG'); });
    const p=ready(s,{kind:'pending',optionId});
    const copy=ready(s,{kind:'pending',optionId});
    expect(p).toEqual(copy); expect(rand).not.toHaveBeenCalled(); expect(s).toEqual(original);
    expect(p.possession).toBe('pending'); expect(p.action).toBeNull();
    expect(previewLoadout(s,owned(frost),ctx)).toMatchObject({reason:'not-owned'});
    const realNext=resolveCuratedPick(s,optionId,()=>.32)!;
    const claimed={...s,...realNext};
    expect(p.after.tower).toEqual(makeHordeSetup(swap(claimed,frost),plan,10));
    expect(p.acquisition?.tower).toEqual(makeHordeSetup(claimed,plan,10));
    expect(ready(claimed,owned(frost)).action?.args).toEqual(['weapon',frost]);
    expect(previewLoadout(s,{kind:'pending',optionId:'future'},ctx)).toMatchObject({reason:'not-pending'});
    const art=Object.values(CURATED_OPTION_MAP).find(o=>o.kind==='technique')!;
    expect(previewLoadout({...s,pendingCuratedPick:{optionIds:[art.id,optionId,'x']}},{kind:'pending',optionId:art.id},ctx)).toMatchObject({reason:'not-relic'});
  });
});

describe('explicit, single-use Store action', () => {
  const live=useGameStore.getState;
  function prepare() {
    const save=vi.fn();
    useGameStore.setState({...start(4,[silk,cleaver,box]),saveEpoch:7,saveStatus:'ready',saveNow:save});
    const open=()=>equipDecision(ready(live(),owned(silk)).action!,live);
    return {open,save};
  }
  it('commits using the real store, then reopens a real tower setup, without in-advance consumption or guessed switches', () => {
    const {open,save}=prepare(), p=ready(live(),owned(silk)), confirm=open();
    expect(confirm('automatic')).toBe('requires-player'); expect(save).not.toHaveBeenCalled();
    useGameStore.setState({lastSavedAt:999,spiritStones:2000});
    expect(confirm('confirm')).toBe('equipped'); expect(save).toHaveBeenCalledTimes(1);
    expect(confirm('confirm')).toBe('closed'); expect(save).toHaveBeenCalledTimes(1);
    expect(live().equippedBySlot.weapon).toBe(silk);
    const setup=live().beginInk(plan,10);
    expect(setup).toEqual(p.after.tower);
    if (setup) live().leaveInk(setup);
    const resumed=parseSave(serializeSave(live(),999),999)!;
    expect(ready(resumed,owned(silk)).before.tower).toEqual(p.after.tower);
  });

  it.each(['cancel','keep'] as const)('never equips after a %s decision', d => {
    const {open,save}=prepare(), decide=open();
    expect(decide(d)).toBe(d);expect(decide('confirm')).toBe('closed');
    expect(save).not.toHaveBeenCalled(); expect(live().equippedBySlot.weapon).toBe(wood);
  });

  it('invalidates on reload, loan, inventory loss, gift, swap, new binding, stale save; not on a clock tick', () => {
    const {open,save}=prepare();
    const orig=live();
    const edits: Partial<typeof orig>[]=[
      {saveEpoch:8},{saveStatus:'stale'},{sectTeaching:{2:{relicId:silk}}},{ownedRelics:[wood]},
      {equippedBySlot:{...orig.equippedBySlot,artifact:box}},{relicSpiritExp:{[cleaver]:450}},
      {natalWeaponId:wood},equipRelicSlot(orig,'weapon',cleaver)!,
      {towerInk:{...orig.towerInk,auto:!orig.towerInk.auto}},{towerInk:{...orig.towerInk,form:'thunder',stance:'B'}},
    ];
    for (const edit of edits) {
      useGameStore.setState(orig,true);
      const decide=open();useGameStore.setState(edit);expect(decide('confirm')).toBe('stale');
    }
    useGameStore.setState(orig,true);const a=open(),b=open();
    expect(a('confirm')).toBe('equipped'); expect(b('confirm')).toBe('already-worn');
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('a serialized old decision cannot be replayed even at the same numeric epoch; a fresh session may preview again', () => {
    const {save}=prepare();
    const p=ready(live(),owned(silk));
    const old=JSON.parse(JSON.stringify(p.action));
    expect(old.saveEpoch).toBe(live().saveEpoch);
    expect(equipDecision(old,live)('confirm')).toBe('stale');
    expect(save).not.toHaveBeenCalled();
    expect(equipDecision(ready(live(),owned(silk)).action!,live)('confirm')).toBe('equipped');
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('honors the existing live combat gate and reports a failed Store save rather than a fake durable success', () => {
    const {open,save}=prepare(), owner={};
    setBattleActive(owner,true);
    try { expect(open()('confirm')).toBe('store-rejected'); } finally { setBattleActive(owner,false); }
    expect(save).not.toHaveBeenCalled();expect(live().equippedBySlot.weapon).toBe(wood);
    useGameStore.setState({saveNow:()=>useGameStore.setState({saveStatus:'unavailable'})});
    expect(open()('confirm')).toBe('save-unconfirmed');
  });
});

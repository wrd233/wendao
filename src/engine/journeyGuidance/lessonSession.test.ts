import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {useGameStore as store} from '../../store/useGameStore';
import {createOriginalApi23} from '../../store/natalCraft';
import {openTaughtArena24} from '../../store/firstJourney/lessonWitness24';
import {startArenaEncounter} from '../../store/firstJourney/arena';
import {REALMS} from '../../data/realms';
import {DAO_IDS} from '../../data/daoLadder';
import {RELIC_MAP} from '../../data/relicsAndTechniques';
import {createCombatTestEnvironment,seedCombatRandom} from '../../test/combatHarness';
import {createInitialState,serializeSave,parseSave} from '../saveEngine';
import {inkSynth} from '../../audio/inkSynth';
import {seededRandom} from '../../utils/random';
import {runInkDuel} from '../towerInk';
import {readTowerSettlement} from '../lootReceipt';
import {createJourneyGuide} from './guide';
import {createLessonSession24,lessonKeys24,type LessonKey} from './lessonSession';
import {locateJourneyTask24,measureJourneyAction24} from './reachability';

const T=1790000000000;const get=store.getState;
let ep=0;
function load(seed=17,realm=0){
  const state=createInitialState(T,seededRandom(seed));
  store.setState({...state,realmIndex:realm,unlockedSystems:[...REALMS[realm].unlocksSystems], soundEnabled:false,saveEpoch:++ep,saveStatus:'ready'});
  const guide=createJourneyGuide(get), session=createLessonSession24(get,guide);
  return {session,guide};
}
type Session=ReturnType<typeof load>['session'];
function open(session:Session,id:LessonKey,entity?:string) {
  const p=session.request(id,entity);if(!p.ok)throw Error(id+': '+p.reason);
  const {ticket:t}=p;
  expect(session.mount(t,{mounted:true,system:t.system,entity:t.entity??undefined})).toBe('ready');return t;
}
beforeEach(()=>{createCombatTestEnvironment(); seedCombatRandom(17);});
afterEach(()=>{store.setState(store.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();inkSynth.enabled=true;});

describe('attention and deliberate learning',()=>{
  it('four facts stay distinct; a shown, disabled, missed, idle or canceled action grants nothing',()=>{
    const {session:s}=load();const q=s.request('breath');if(!q.ok)throw Error(q.reason);const t=q.ticket;
    const row=()=>s.catalog().find(c=>c.id==='breath');
    expect(row()).toMatchObject({open:true,mastered:false,recommended:true,executable:false});
    expect(s.mount(t,{system:'meridian',mounted:false})).toBe('loading');
    expect(s.mount(t,{system:'gear',mounted:true})).toBe('wrong-scene');
    expect(s.mount(t,{system:'meridian',mounted:true,disabled:true})).toBe('disabled-control');
    expect(s.observe(t,{verb:t.verb},()=>{})).toBe('not-mounted');
    expect(s.mount(t,{system:'meridian',mounted:true})).toBe('ready');
    expect(s.observe(t,{verb:t.verb},()=>get().tick(1))).toBe('no-action-evidence');
    expect(s.observe(t,{verb:t.verb},()=>undefined)).toBe('no-action-evidence');
    expect(row()).toMatchObject({mastered:false,executable:true});
    s.background();expect(s.observe(t,{verb:t.verb},()=>{})).toBe('stale');
    const retry=open(s,'breath');expect(s.observe(retry,{verb:retry.verb},()=>get().manualMeditate())).toBe('confirmed');
    expect(row()).toMatchObject({mastered:true,executable:false});
    const before=serializeSave(get(),T);s.skip();open(s,'breath');s.skip();expect(serializeSave(get(),T)).toEqual(before);
    expect(new Set(s.catalog().map(row=>row.id)).size).toBe(25);expect(lessonKeys24).toEqual(expect.arrayContaining(DAO_IDS));
  });
  it('mount serial, imports and life changes invalidate proofs; skipped hints never swallow a valid input',()=>{
    const {session:s,guide:g}=load(),a=open(s,'breath'),staleNav=g.beginNavigation(),current=g.beginNavigation();
    expect(current('meridian','guide').status).toBe('accepted');expect(staleNav('gear','guide').status).toBe('stale');
    const b=open(s,'breath');expect(s.mount(a,{system:'meridian',mounted:true})).toBe('stale');
    s.skip();expect(s.observe(b,{verb:b.verb},()=>get().manualMeditate())).toBe('stale');expect(get().mainQuest.meditate).toBe('complete');
    let x=open(s,'breath');const raw=serializeSave(get(),T);store.setState({...parseSave(raw,T)!,saveEpoch:++ep});
    expect(s.observe(x,{verb:x.verb},()=>{})).toBe('stale');expect(s.state().proofs).toEqual([]);
    x=open(s,'breath');store.setState({reincarnationCount:get().reincarnationCount+1});
    expect(s.mount(x,{system:'meridian',mounted:true})).toBe('stale');
  });
  it('no forced detour for a pending payment, early breakthrough, or deliberate exploration; rights stay available',()=>{
    const {guide:g}=load();get().manualMeditate();
    expect(g.read()).toMatchObject({pending:{fixed:'meditate'},primary:{target:{kind:'opening',id:'meridian'}}});
    const s=g.bind();s({type:'dismiss'});expect(g.read().primary).toBeNull();
    expect(g.read({source:'chapter',target:{kind:'goal',id:'meditate'}}).primary?.reason).toBe('fixed-reward');
    const a=get();expect(a.claimMainQuest('meditate')).toBe(true);
    expect(measureJourneyAction24(a,get(),{kind:'goal',id:'meditate'})).toBe('payment-once');expect(get().claimMainQuest('meditate')).toBe(false);
    const {guide:g2}=load();get().manualMeditate();g2.beginNavigation()('combat','chosen');
    expect(g2.read().primary).toBeNull();expect(g2.read().offers.available.some(q=>q.key==='fixed:meditate')).toBe(true);
  });
  it('a return modal does not mask the paid overnight furnace; dismissing help still suppresses suggestions',()=>{
    const {guide:g}=load(17,4);const after=get();
    const summary={garden:{picked:0,used:6,stored:0,stopped:'药材尚未齐，待草熟再开炉'}};
    const v=g.read({source:'offline',summary,opening:{pendingConfirmation:true}});
    // The normal modal sets pendingOfflineSummary; no second automatic navigation is ever issued here.
    expect(v.primary??v.nextAfterDismiss).toMatchObject({reason:'return-furnace',system:'alchemy'});
    expect(g.read({source:'offline',summary,opening:{dismissed:true}}).primary).toBeNull();
    expect(g.read({source:'home',opening:{pendingConfirmation:true}}).primary).toBeNull();
    expect(get()).toBe(after);
  });
  it('a first formal node, breakthrough, sowing/building and manual kiln have real witnesses; offline gift alone never teaches',()=>{
    const {session:s}=load();get().manualMeditate();for(let n=0;n<45;n++)get().manualMeditate();
    const node=open(s,'meridian','qi_1');
    expect(s.observe(node,{verb:node.verb,entity:'qi_1'},()=>get().unlockMeridian('qi_1'))).toBe('confirmed');
    const b=get().beginInk({form:'sword',stance:'A',auto:true},1)!;expect(get().launchInk(b)).toBe(true);
    const x=runInkDuel(b);expect(get().settleInk(b,x)).toBe(true);
    for(let n=0;n<70;n++)get().manualMeditate();
    const advance=open(s,'breakthrough');expect(s.observe(advance,{verb:advance.verb},()=>get().attemptBreakthrough())).toBe('confirmed');
    expect(get().realmIndex).toBe(1);
    const {session:h}=load(42,4);store.setState({spiritStones:3500,herbs:{green_spirit_grass:6}});
    const cell=get().caveGrid.flatMap((row,r)=>row.map((v,c)=>({v,r,c}))).find(p=>!p.v.buildingId)!;
    const entity=cell.r+','+cell.c+':spirit_spring', cave=open(h,'cave',entity);
    expect(h.observe(cave,{verb:cave.verb,entity},()=>get().placeCaveBuilding(cell.r,cell.c,'spirit_spring'))).toBe('confirmed');
    const kiln=open(h,'alchemy','qi_gathering_pill');
    expect(h.observe(kiln,{verb:kiln.verb,entity:kiln.entity!},()=>get().craftPillNow())).toBe('confirmed');
    expect(get().alchemy.batch).toMatchObject({recipeId:'qi_gathering_pill'});
  });
  it('the original contract must be eligible, quoted, deliberately accepted and read from its own object',()=>{
    const {session:s}=load(17,2);
    // Real sword use, not laboratory mutation of bonded/used.
    const setup=get().beginInk({form:'sword',stance:'A',auto:true},1)!;expect(get().launchInk(setup)).toBe(true);
    const battle=runInkDuel(setup);expect(get().settleInk(setup,battle)).toBe(true);
    const api=createOriginalApi23(get,()=>false);
    const original=api.listOriginals23().items.find(i=>i.species==='relic_wooden_sword'&&i.used>0);
    if(!original)throw Error('no used original');
    const l=open(s,'contract',original.id);
    const price=api.previewOriginalAction23({type:'life',action:{kind:'bind',id:original.id}});if(!price.ok)throw Error(price.reason);
    expect(s.observe(l,{verb:l.verb,entity:l.entity!},()=>api.listOriginals23())).toBe('no-action-evidence');
    expect(s.observe(l,{verb:l.verb,entity:l.entity!},()=>api.commitOriginalAction23(price.ticket,{deliberate:true}))).toBe('confirmed');
    expect(api.listOriginals23().contract).toBe(original.id);
    expect(s.request('contract',original.id)).toMatchObject({ok:false,reason:'no-eligible-original'});
  });
  it('observes the true asynchronous arena receipt before cleanup and does not award a second time',()=>{
    const {session:s}=load(73,4);store.setState({bestTowerWave:39,realmIndex:4});
    const t=open(s,'arena','lu_qingsong');
    let h:ReturnType<typeof openTaughtArena24>=null;
    h=openTaughtArena24(s,t,'lu_qingsong',{receipts:true,onEnd:()=>{h?.close()}});
    if(!h)throw Error('no encounter');h.duel.setAssist(true);
    for(let i=0;i<48000&&!h.duel.getHud().result;i++)h.duel.step();
    expect(h.read().state).toBe('closed');expect(h.lessonResult()).toBe('confirmed');
    expect(s.state().proofs).toContain('arena');const cash=get().spiritStones;h.close();expect(get().spiritStones).toBe(cash);
    const old=open(s,'arena','lu_qingsong'), unused=startArenaEncounter('lu_qingsong',{receipts:true})!;
    const late=s.watchArena(old,'lu_qingsong',unused);s.background();unused.close();expect(late()).toBe('stale');
  });
  it('a later navigation revokes an old callback, without swallowing its legitimate player action',()=>{
    const {session:s,guide:g}=load();const t=open(s,'breath');
    expect(g.beginNavigation()('combat','chosen').status).toBe('accepted');
    expect(s.observe(t,{verb:t.verb},()=>get().manualMeditate())).toBe('stale');
    expect(get().mainQuest.meditate).toBe('complete');expect(s.state().proofs).toEqual([]);
  });
  it('a removed or replaced arena surface cannot claim its delayed receipt, but payment still lands',()=>{
    for(const remount of [false,true]){
      const {session:s}=load(73,4);store.setState({bestTowerWave:39});const t=open(s,'arena','lu_qingsong');
      const h=openTaughtArena24(s,t,'lu_qingsong',{receipts:true});if(!h)throw Error('no official encounter');
      expect(s.mount(t,{mounted:false,system:'arena'})).toBe('loading');
      if(remount)expect(s.mount(t,{mounted:true,system:'arena',entity:'lu_qingsong'})).toBe('ready');
      h.duel.setAssist(true);for(let i=0;i<48000&&!h.duel.getHud().result;i++)h.duel.step();
      expect(h.read().state).toBe('credited');expect(get().lifeDefeatedMasters).toContain('lu_qingsong');
      expect(h.lessonResult()).toBe('stale');expect(s.state().proofs).toEqual([]);h.close();
    }
  });
  it('true tower settlement, retained gear, known empty/withdrawn results, then retry; primary never fabricates ownership',()=>{
    const {session:s,guide:g}=load();const send=g.bind();
    send({type:'arrived',location:'combat',via:'guide'});
    const duel=(n:number,auto:boolean,t?:ReturnType<typeof open>)=>{
      const setup=get().beginInk({form:'sword',stance:'A',auto},n)!;expect(get().launchInk(setup)).toBe(true);
      const a=get(),r=runInkDuel(setup);send({type:'bout-start',bout:a.towerInk.bouts,floor:n,mode:auto?'auto':'manual'});
      const settle=()=>{const ok=get().settleInk(setup,r);if(ok){const leg=readTowerSettlement(a,get(),{floor:n,won:r.won})!.leg;send({type:'bout-end',leg})}return ok};
      if(t)expect(s.observe(t,{verb:t.verb,entity:t.entity??undefined,floor:n,won:r.won},settle)).toBe('confirmed');else settle();
      return r;
    };
    duel(1,true,open(s,'combat'));for(let n=2;n<=5;n++)duel(n,true);
    const id='relic_silk_sword';expect(get().ownedRelics).toContain(id);
    const gear=open(s,'gear',id);send({type:'compare',id});send({type:'decision',id,choice:'kept'});
    expect(s.observe(gear,{verb:gear.verb,entity:id},()=>{})).toBe('no-action-evidence');
    const w=get().equippedBySlot[RELIC_MAP[id].slot];duel(5,true,gear);
    expect(get().equippedBySlot.weapon).toBe(w);
  });
  it('remaining scene handholds witness a real first action, not the controlled setup',()=>{
    // Isolated funded late-life laboratory. These grants are not reported as natural progression.
    const {session:s}=load(42,9);store.setState({spiritStones:2_000_000,spirit:3000,daoEssence:700,talentPoints:12,
      discoveredCodex:[...get().discoveredCodex,'codex_herb_green'],
      daoTiers:{market_tycoon:2,sect_court:1},ownedCurios:['bronze_mirror'],deductionPointsEarned:5000});
    const go=(k:LessonKey,id:string|undefined,run:()=>unknown)=>{
      const t=open(s,k,id);expect(s.observe(t,{verb:t.verb,entity:id},()=>undefined),k).toBe('no-action-evidence');
      expect(s.observe(t,{verb:t.verb,entity:id},run),k).toBe('confirmed');
    };
    go('market','0:'+get().bazaar.slots[0].productId,()=>get().buyBazaarSlot(0));
    go('codex','bronze_mirror',()=>get().displayCurio('bronze_mirror',true));
    go('talents','path_breath',()=>get().unlockTalent('path_breath'));
    go('clones','0',()=>get().assignCloneJob(0,'travel'));
    go('school','wanbao',()=>get().joinSchool('wanbao'));
    go('prestige','sword',()=>get().selectLifeDoctrine('sword'));
    get().establishSect('松间');expect(get().sect.name).toBe('松间');
    go('sect',undefined,()=>get().recruitSectDisciple());
    go('laws','reverse_venom',()=>get().comprehendLaw('reverse_venom'));
    go('refining','relic_wooden_sword',()=>get().beginRefinement('relic_wooden_sword','silver','stones'));
  });
  it('all seven paths can confirm a real recollection-tier action; rejected native owners keep their own lessons',()=>{
    for(const path of DAO_IDS){
      const {session:s}=load(42,10);store.setState({reincarnationCount:2,everDaoTiers:{[path]:1}});
      const t=open(s,path);expect(s.observe(t,{verb:t.verb,entity:t.entity??undefined},()=>undefined),path).toBe('no-action-evidence');
      expect(s.observe(t,{verb:t.verb,entity:t.entity??undefined},()=>get().advanceDaoTier(path)),path).toBe('confirmed');
      expect(get().daoTiers[path],path).toBe(1);
    }
    for(const [system,lesson] of [['gear','sword-deck'],['sect','sect-march']] as const){
      const {guide:g,session:s}=load(17,9), bind=g.bind();bind({type:'arrived',location:system,via:'chosen'});
      expect(bind({type:'native-open',owner:'specialist',system,lesson}).status).toBe('accepted');
      expect(s.request(system)).toMatchObject({ok:false,reason:'local-owner'});expect(s.state().proofs).toEqual([]);
    }
  });
  it('locked task finds a live prerequisite; receipts, inactive trials and unchanged state have no invented progression',()=>{
    const {guide:g}=load();const target={kind:'side',id:'master_hunter'} as const;
    const id=g.read().evidence.sides.find(r=>r.id.includes('master'))?.id??g.read().evidence.sides.find(r=>!r.visibleInScroll)!.id;
    const explicit={...target,id}, route=locateJourneyTask24(get(),explicit);
    expect(route.trail[0]).toBe('side:'+id);expect(route.requirement).toEqual({kind:'cultivation'});
    expect(route.decision?.system && get().unlockedSystems.includes(route.decision.system)).toBe(true);
    expect(measureJourneyAction24(get(),get(),explicit)).toBe('no-evidence');
    expect(locateJourneyTask24(get(),{kind:'trial'}).reason).toBe('trial-inactive');
  });
});

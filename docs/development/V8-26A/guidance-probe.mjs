// The same native-action measurements run against the supplied base or current checkout.
// Do not replace unknown receipts with estimates. All high-realm fixtures below are synthetic.
export function sampleGuidance(E,base,assert){
 const t=1790000000000,store=E.store,get=store.getState,ram=new Map();
 const localStorage={getItem:k=>ram.get(k)??null,setItem:(k,v)=>ram.set(k,v),removeItem:k=>ram.delete(k)};
 Object.assign(globalThis,{window:{localStorage,matchMedia:()=>({matches:true})},localStorage});
 E.inkSynth.enabled=false;Date.now=()=>t;
 function realm(n,patch={},seed=17){ram.clear();Math.random=E.seededRandom(seed);E.saveSession.load();
  const f=E.createInitialState(t,E.seededRandom(seed));
  store.setState({...f,realmIndex:n,unlockedSystems:E.REALMS[n].unlocksSystems.slice(),saveEpoch:19,saveStatus:'ready',soundEnabled:false,...patch});return get();
 }
 const grid=entries=>{const g=E.createInitialState(t,()=>.5).caveGrid;for(const [r,c,step] of entries)g[r][c]={row:r,col:c,...step};return g};
 const forest={buildingId:'herb_plot',level:1,farm:{herbId:'crimson_ginseng',plantedAt:t-12000,progressSec:12}};
 const observations=[],add=(id,row)=>observations.push({id,...row});
 const actual=(label,a,b)=>assert.deepEqual(a,b,label);
 // Pre-existing gameplay route, not a comparator implemented for this work.
 realm(2,{spiritStones:900,selectedBuildingId:'herb_plot',caveGrid:grid([[0,0,forest],[0,1,{buildingId:'herb_plot',level:1}]])});
 let route=E.mainQuestStepRoute(get(),'plant_herb');
 const cell=route.anchor.match(/^cave-cell-(\d+)-(\d+)$/);assert(cell,route.anchor);
 get().clickCaveCell(+cell[1],+cell[2]);
 const fields=get().caveGrid[0].slice(0,2).map(c=>c.farm?.herbId??null);
 actual('farm.empty-before-occupied',fields,base?['green_spirit_grass',null]:['crimson_ginseng','green_spirit_grass']);
 add('farm-keep-existing',{anchor:route.anchor,current:fields,retainedWorkSec:get().caveGrid[0][0].farm?.progressSec??0});
 realm(3,{spiritStones:50000,selectedBuildingId:'herb_plot',caveGrid:grid([[0,0,{buildingId:'sword_corridor',level:1}]])});
 route=E.mainQuestStepRoute(get(),'plant_herb');const dest=route.anchor.match(/^cave-cell-(\d+)-(\d+)$/);assert(dest,route.anchor);
 get().clickCaveCell(+dest[1],+dest[2]);const planted=get().caveGrid[+dest[1]][+dest[2]].buildingId==='herb_plot';
 actual('footprint.never-points-inside',planted,!base);add('multi-cell-road',{anchor:route.anchor,built:planted});
 realm(5);store.setState({rescueEvent:{source:'clones',serial:3},clones:{...get().clones,notices:[{eventId:'sword_tomb',serial:9}]}});
 route=E.cloneRoute(get(),true);actual('notice.match-identity',route.anchor,base?'clone-rescue':'journey-letter');
 add('letter-not-for-rescue',{anchor:route.anchor,requested:get().clones.notices[0].serial,rescue:get().rescueEvent.serial});
 const laws=['astral_echo','wall_word'];realm(10,{reincarnationCount:2,learnedLaws:laws,equippedLaws:[laws[0]],daoEssence:0});
 const needed={id:'laws',current:0,required:2,system:'laws',label:''};
 route=E.gateRoute(get(),needed);actual('law.fill-free-slot-before-witness',route.anchor,'law-weave-'+laws[base?0:1]);
 const before=get().equippedLaws.slice();
 // The old anchor was only an inspection: do NOT simulate a toggle/remove or invent a receipt for it.
 if(!base)assert(get().changeLaw(laws[1]));actual('law.equip-not-proof',E.verifiedActiveLaws(get()).length,0);
 add('third-life-two-laws',{anchor:route.anchor,before,after:get().equippedLaws,verified:E.verifiedActiveLaws(get()).length,cost:0});
 realm(2,{bestTowerWave:5,unlockedMeridians:['dantian','small_cycle'],lifeManualTowerWave:5});
 store.setState({towerInk:{...get().towerInk,seen:[5],conquered:[5],bouts:8}});
 const re=E.createJourneyGuide(get).read();add('reopen-without-breath',{primary:re.primary?.target.kind??null,receipt:get().mainQuest.meditate??null});
 actual('reopened.actionable-candidate',re.primary?.target.kind??null,base?null:'cultivation');
 actual('reopened.manual-entitlement-unchanged',get().mainQuest.meditate,undefined);
 // Same already-earned frontier, same time, same randomly seeded production. The older
 // route names farming/tower as alternatives. Select its tower alternative, not a straw-man extra action.
 for(const sec of [900,28800]){
  realm(5,{bestTowerWave:45});get().assignCloneJob(0,'travel');
  const flags=E.mainQuestStepRoute(get(),'dispatch_clone');actual('second-slot-exists',flags.anchor,'clone-job-1');
  if(!base){const advice=E.readRealmChoice26(get(),{pace:'idle',skipClaim:true});
    actual('must-imprint-first',advice.primary?.action.method,'imprintBestWave');get().imprintBestWave();}
  get().assignCloneJob(1,'tower');
  const production=E.calculateOfflineProgress(get(),sec,E.seededRandom(17)),cl=production.summary.clones;
  assert(base?cl.towerRuns===0:cl.towerRuns>0,'earned frontier must work only once imprinted');
  add('clone-'+sec,{sec,wave:get().imprintedSweepWave,towerRuns:cl.towerRuns,trips:cl.trips,cloneStones:cl.stones,herbs:cl.herbs,fragments:cl.fragments,source:'calculateOfflineProgress'});
  const ids=['inverted_elements','emerald_rebirth'];realm(10,{reincarnationCount:2,spiritStones:20000,learnedLaws:ids,equippedLaws:[ids[0]],daoEssence:0});
  assert(get().placeCaveBuilding(0,0,'herb_plot'));assert(get().placeCaveBuilding(0,1,'sword_pool'));const door=E.gateRoute(get(),needed);
  if(!base){actual('own-before-rest',door.anchor,'law-weave-'+ids[1]);assert(get().changeLaw(ids[1]));}
  const night=E.calculateOfflineProgress(get(),sec,E.seededRandom(17));store.setState(night.nextState);
  const credited=E.verifiedActiveLaws(get()).map(l=>l.id);actual('laws-witnessed-not-assumed',credited,base?[ids[0]]:ids);
  add('returning-third-life-'+sec,{sec,door:door.anchor,verified:credited,plotId:get().caveGrid[0][0].farm?.herbId??null,source:'calculateOfflineProgress'});
 }
 if(base)return observations;
 const choose=pace=>E.readRealmChoice26(get(),{pace,skipClaim:true}).primary;
 for(const pace of ['active','idle']){
  function use(id,expected,custom={},check){
   const q={pace,skipClaim:true,...custom},s=get(),before=E.serializeSave(s,t),r=E.readRealmChoice26(s,q).primary;
   assert(r,id+' needs an offer');actual(id+'.method',r.action.method,expected);
   actual(id+'.read-only',E.serializeSave(get(),t),before);
   const receipt=r.receipt;
   if(expected!=='inspect'){
    const f=get()[expected];assert(typeof f==='function',expected+' must be native Store method');
    const v=f(...r.action.args);assert.notEqual(v,false,id+'.native refused');check?.(get(),r);
    // Independently read the declared receipt, not the return value of the method.
    if(receipt.when==='action'){
     const tokens=receipt.field.split('.'),op=tokens.at(-1);
     const list=['includes','nonempty'].includes(op);
     const raw=(list?tokens.slice(0,-1):tokens).reduce((x,k)=>x?.[k],get());
     if(op==='includes')assert(Array.isArray(raw)&&raw.includes(receipt.expected),id+'.native.'+receipt.field);
     else actual(id+'.native.'+receipt.field,op==='nonempty'?Array.isArray(raw)&&raw.length>0:raw,receipt.expected);
    }
   }
   add(pace+':'+id,{method:expected,args:r.action.args,source:r.source,goal:r.goal,cost:r.cost,field:receipt.field,when:receipt.when,expected:receipt.expected});
  }
  realm(0);use('new','manualMeditate',{},s=>actual('record',s.mainQuest.meditate,'complete'));
  store.setState({qi:400});use('first-node','unlockMeridian',{},(s,r)=>{assert(s.unlockedMeridians.includes(r.action.args[0]));actual('first-node.price',r.cost.qi,400-s.qi)});
  realm(2,{spiritStones:550});use('foundation','placeCaveBuilding',{},(s,r)=>actual('building',s.caveGrid[r.action.args[0]][r.action.args[1]].buildingId,'herb_plot'));
  // The new plot is ALREADY sown. A second purchase is not a recommendation.
  assert(get().caveGrid.flat().some(c=>c.farm?.herbId==='green_spirit_grass'));assert.notEqual(choose(pace)?.action.method,'clickCaveCell');
  realm(2,{spiritStones:550,selectedBuildingId:null,caveGrid:grid([[0,0,{buildingId:'herb_plot',level:1}]])});
  use('exit-demolish','selectBuilding');
  use('sow','clickCaveCell',{},(s,r)=>actual('seed',s.caveGrid[r.action.args[0]][r.action.args[1]].farm.herbId,'green_spirit_grass'));
  realm(4,{bestTowerWave:30,spiritStones:900,herbs:{green_spirit_grass:8}});
  if(pace==='idle')use('golden-imprint','imprintBestWave',{},s=>assert(s.imprintedSweepWave>0));
  use('golden-furnace','craftPillNow',{},s=>{actual('real-bill',s.herbs.green_spirit_grass,6);assert(s.alchemy.batch)});
  realm(5,{bestTowerWave:45});use('nascent-select-travel','assignCloneJob',{},s=>actual('travel',s.clones.slots[0].job,'travel'));
  use('nascent-avoid-empty-tower','imprintBestWave');use('nascent-second-seat','assignCloneJob',{},s=>actual('tower',s.clones.slots[1].job,'tower'));
  realm(6,{spiritStones:3e6,daoTiers:{sect_court:1}});use('deity-sect','establishSect',{sectName:'试山'},s=>{actual('sect',s.sect.name,'试山');assert(s.spiritStones<3e6)});
  use('deity-first-candidates','ensureSectRecruitPool',{},s=>assert(s.sect.recruitPool.length));
  realm(8,{pocketCores:[{id:0,generation:2,qiPerSec:32,spiritPerSec:2,relicExpPerSec:1}]});
  use('void-install','installPocket',{},(s,r)=>assert(E.installedPocketIds(s.caveGrid).has(r.action.args[0])));
  realm(9,{daoEssence:120});use('concord-learn','comprehendLaw',{},(s,r)=>{assert(s.equippedLaws.includes(r.action.args[0]));actual('no-phantom-proof',E.verifiedActiveLaws(s).length,0)});
  realm(10,{reincarnationCount:2,learnedLaws:laws,equippedLaws:[laws[0]],daoEssence:0});
  use('mahayana-returned-knowledge','changeLaw',{},s=>actual('no-cost',s.daoEssence,0));
  realm(11,{ascensionCount:1});use('upper-real-entry','inspect');
  realm(0,{reincarnationCount:9});const vet=choose(pace);assert(vet?.action.method!=='manualMeditate','do not recommend first lesson');
  add(pace+':life-ten',{method:vet?.action.method??null,goal:vet?.goal??null,given:false});
 }
 return observations;
}

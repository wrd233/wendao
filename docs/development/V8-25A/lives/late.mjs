// Late gates are paid/earned by normal actions. No inventory, clock, evidence bits or wins are assigned.
// At most one preparation plan per visit. Never demo a protected kept plot.
export function prepare(g,h) {
  const {get,act,arena,now}=h
  const a=get()
  if(a.realmIndex<8||a.realmIndex>10)return false
  const before=get()
  for(const id of ['emerald_rebirth','mirror_imprint'])
    if(!get().learnedLaws.includes(id))act('learn-law',s=>s.comprehendLaw(id),{id})
    else if(!get().equippedLaws.includes(id))act('align-known-law',s=>s.changeLaw(id),{id})
  if(get().realmIndex>=9&&!get().daoEvidence.verifiedLaws?.includes('emerald_rebirth')&&!get().caveGrid.flat().some(c=>c.farm?.herbId)){
    const p=get().caveGrid.flat().find(c=>c.buildingId==='herb_plot')
    if(p){get().selectBuilding('herb_plot');get().selectSeed('green_spirit_grass');act('sow',s=>s.clickCaveCell(p.row,p.col),{r:p.row,c:p.col})}
  }
  const rank=()=>(get().daoTiers.cave_world??0)
  const form=id=>act('template',s=>s.arrangeCaveTemplate(id,true),{id})
  if(rank()<1){form('herbs');form('qi');act('cave-rank',s=>s.advanceDaoTier('cave_world'))}
  if(rank()===1){
    for(let i=0;i<4&&!get().daoClues.some(c=>c.dao==='cave_world');i++){form('herbs');form('qi')}
    if(!get().daoEvidence.placedWonder){
      const advice=()=>g.readAscensionRecovery(get(),now())?.step
      if(advice()?.action==='challenge-for-fixed-plan')arena(advice().masterId)
      const offer=advice();if(offer?.action==='review-visible-offer'&&!offer.shortfall)act('buy-visible-plan',s=>s.buyBazaarSlot(offer.index),{id:offer.id})
      const step=advice()
      if(step?.action==='plan-crossing'&&!step.plan.occupied.some(c=>c.protected)&&!step.plan.shortfall){
        for(const c of step.plan.occupied)act('clear-crossing',s=>s.demolishCaveCell(c.row,c.col),{r:c.row,c:c.col})
        for(const c of step.plan.placements)act('place-crossing',s=>s.placeCaveBuilding(c.row,c.col,c.building),{r:c.row,c:c.col,id:c.building})
      }
    }
    act('cave-rank',s=>s.advanceDaoTier('cave_world'))
  }
  if(rank()>=2&&(!get().pocketCores.length||get().pocketCores.some(c=>c.generation<2))){
    if(!g.evaluateGameCave(get()).hasFiveElementCycle){
      for(const c of get().caveGrid.flat().filter(c=>['sword_corridor','taiji_pool','thunder_hall'].includes(c.buildingId)))act('retire-crossing',s=>s.demolishCaveCell(c.row,c.col))
      form('qi')
    }
    if(!get().pocketCores[0]&&!g.inspectPocketSeal(get()).reason)act('seal',s=>s.sealPocket(undefined,true))
    const core=get().pocketCores[0],seat=()=>get().caveGrid.flat().find(c=>c.pocketCoreId===core?.id)
    if(core&&!seat()){
      const p=g.evaluateGameCave(get()).cycle[0]
      if(p){act('clear-seat',s=>s.demolishCaveCell(p.row,p.col));act('install',s=>s.installPocket(core.id,p.row,p.col))}
    }
    act('cave-rank',s=>s.advanceDaoTier('cave_world'))
    if(rank()>=3&&core?.generation===1&&seat()&&!g.inspectPocketSeal(get()).reason){
      const p=seat()
      if(act('second-seal',s=>s.sealPocket(undefined,true)))act('second-install',s=>s.installPocket(s.pocketCores[0].id,p.row,p.col))
    }
  }
  return get()!==before
}

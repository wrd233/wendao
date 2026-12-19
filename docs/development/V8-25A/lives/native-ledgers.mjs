// A boundary row belongs to the state visible when a real Store call returns. No invented internal transfers.
export function expandWorld(row, events, prefix, destination) {
  const balances={...row.initial}, byStage=new Map(), bySource=new Map()
  const key=z=>z.join('/')
  for(const {stage} of row.stages)byStage.set(key(stage),{stage,choices:0,ritualGuards:0,begin:0,return:0,reincarnate:0,
    observedSwitches:0,away:0,battleCredits:0,battles:0,last:null})
  for(const e of events){
    const id=key(e.stage),s=byStage.get(id)
    if(!s)throw Error('lives.stage.observed-without-stage:'+id)
    switch(e.kind){
      case 'breakthrough': s.choices++;break
      case 'guard': s.ritualGuards++;break
      case 'begin-ascension': s.begin++;break
      case 'return': s.return++;break
      case 'reincarnate': s.reincarnate++;break
      case 'choose-destiny': s.observedSwitches++;break
      case 'away': s.away++;break
      case 'tower-settlement': s.battles++;s.battleCredits+=Number(e.fresh.length>0||e.herbCredit.length>0);break
    }
    for(const [currency,delta] of Object.entries(e.d)){
      if(currency==='feather')continue // obsolete pilot projection; specific herbs come exclusively from V21.herbs
      balances[currency]+=delta
      const k=[id,e.kind,currency].join('~'),v=bySource.get(k)??[0,0]
      v[delta>=0?0:1]+=Math.abs(delta);bySource.set(k,v)
    }
    s.last={...balances}
  }
  let carried={...row.initial}
  for(const s of byStage.values()){
    carried=s.last??carried
    destination.decisions.push([...prefix,...s.stage,s.choices,s.ritualGuards,s.begin,s.return,s.reincarnate,s.observedSwitches,
      s.away,s.battles,s.battleCredits,s.battles?s.battleCredits/s.battles:null])
    for(const [k,n] of Object.entries(carried))if(k!=='feather')destination.holdings.push([...prefix,...s.stage,k,n])
  }
  for(const [k,[credit,spend]] of bySource){
    const [stage,action,unit]=k.split('~');destination.byStage.push([...prefix,...stage.split('/'),action,unit,credit,spend])
  }
}

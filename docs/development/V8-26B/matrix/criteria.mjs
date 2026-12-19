export function eligible(g,meta){
 switch(g){
 case 'dense':return !meta.solo&&meta.bodies>=32
 case 'armored-solo':return meta.solo&&meta.poise>=13&&meta.armor>=.22&&meta.armorWitness.normalProbe<meta.armorWitness.unwarded
 case 'high-speed-chase':return !meta.solo&&meta.chasers/meta.bodies>=.53&&meta.speed>=1
 case 'projectiles':return meta.solo // King's native blood-tide must actually emit physical shots in the records.
 case 'endurance':return meta.bodies>=24&&meta.enemyHP>0
 case 'short-windows':return meta.solo&&[1,2,3,4,6,7,8,12,14].includes(meta.domainId)
 }
}
export function exposed(g,r){
 switch(g){
 case 'dense':return r.abilities.activePeakSampled>=12
 case 'armored-solo':return r.breaks>0||r.hits>0
 case 'high-speed-chase':return r.abilities.activePeakSampled>=12&&r.ticks>120&&(r.abilities.peakObservedChaserSpeed??0)>=3.8
 case 'projectiles':return r.abilities.volleyEmissions>0&&r.abilities.shotPeakSampled>0
 case 'endurance':return r.ticks>=3600
 case 'short-windows':return (r.abilities.shortPaidHits??0)>0&&r.abilities.whiteLast30Sampled>0&&r.abilities.terrainTags.some(t=>['露','群','会','隙','渡','真'].includes(t))
 }
}

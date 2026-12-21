// Small, declared player policy. Wait for a visible enemy wind-up; use ONE guard and
// spend its animation personally. Then restore entrusted movement. No enemy RNG, grants or predicted damage.
export function crownReply(g,entry){
 const ar=g.createArena(entry);let personalAt=null,returned=false
 while(ar.status==='running'&&ar.tick<14400){
   if(personalAt===null&&ar.hazards.some(h=>h.end>=ar.tick&&h.end-ar.tick<=23)){
     g.queueInput(ar,{type:'guard'});personalAt=ar.tick
   }else if(personalAt!==null&&!returned&&ar.tick>=personalAt+34){
     g.queueInput(ar,{type:'mode',mode:'auto'});returned=true
   }
   g.stepArena(ar,3)
 }
 return g.inkResult(ar)
}

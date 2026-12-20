// These tapes describe simulated consent, not what the game forces or how a human ought to play.
export const training=Object.freeze([2,11,17,39,42,61,73,105,217,811,1201,1949])
export const holdouts=Object.freeze([4093,5197,7919])
export const policies=Object.freeze({
  manual:{hours:[2],seconds:[180],actions:[22],fights:4,manual:true,focus:'frontier',advance:true},
  idle:{hours:[8],seconds:[20],actions:[3],fights:1,manual:false,focus:'income',advance:true},
  twice:{hours:[12],seconds:[90],actions:[12],fights:2,manual:false,focus:'frontier',advance:true},
  daily:{hours:[24],seconds:[125],actions:[15],fights:2,manual:false,focus:'frontier',advance:true},
  hunter:{hours:[4],seconds:[110],actions:[14],fights:4,manual:false,focus:'target',advance:true},
  natal:{hours:[6],seconds:[120],actions:[14],fights:3,manual:false,focus:'contract',advance:true},
  artisan:{hours:[6],seconds:[120],actions:[14],fights:3,manual:false,focus:'enhance',advance:true},
  rush:{hours:[3],seconds:[100],actions:[18],fights:2,manual:false,focus:'realm',advance:true},
  reserve:{hours:[6],seconds:[90],actions:[10],fights:2,manual:false,focus:'bank',advance:true,holdAt:4},
})
export const alternate={...policies.manual,hours:[22,2],seconds:[25,180],actions:[4,22],focus:'mixed'}
export const reps=[17,42,73]
export const DAY=86_400_000
export const HORIZON=8
export const nearest=(xs,p)=>{const s=[...xs].sort((a,b)=>a-b);return s.length?s[Math.ceil(s.length*p)-1]:null}

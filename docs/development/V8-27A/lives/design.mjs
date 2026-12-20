// Predeclared independent seeds and decision budgets. A policy is a synthetic chooser, not a person.
export const epoch=1790000000000,H=3600000,D=24*H
export const seeds=[17,42,73,103,137,211,19,31,47,53,67,79,83,97,107,113,127,149,163,181,197,223,241,269,1301,2539,2903,3607,4001,4567,5501,6503]
export const holdout=seeds.slice(-8),cross=seeds.slice(0,6)
export const paces={layer:{hours:4,fights:6,auto:false},mix:{hours:8,fights:3,auto:true},entrust:{hours:6,fights:1,auto:true},away:{hours:24,fights:1,auto:true}}
export const sought={23:'relic_venom_gourd',26:'relic_earth_seal',29:'relic_jiuxiao_armor',31:'relic_water_mirror'}
export const strategies=['natural','dedicated','switch','old','idle']
export const oldRoutes=['traditional','free','adaptive']

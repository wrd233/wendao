export const BASE='7b56af1abd1c46eb0532b5cd1229b96af355169a';
export const short=[17,42,73,103,137,211,269,307,373,419,467,541,601,653,701,757,815,881,947,1009,1061,1129,1201,1277,1301,1433,1559,1627,1741,1867,1973,2089];
export const long=[2203,2309,2423,2539,2657,2741,2833,2963,3037,3163,3253,3371];
export const policies=['old','swap','hunt','balance'], D=86400000, H=D/24, E=1790000000000;
export const capSeeds=short.slice(0,12), wood='old:relic_wooden_sword';
export const floors=[[4,'relic_silk_sword'],[5,'relic_iron_cleaver'],[23,'relic_venom_gourd'],[26,'relic_earth_seal'],[29,'relic_jiuxiao_armor'],[31,'relic_water_mirror']];
export const daysFor=s=>long.includes(s)?90:30, born=s=>E+s*53000;

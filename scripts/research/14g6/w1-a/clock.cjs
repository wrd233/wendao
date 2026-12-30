// Clock and incidental RNG for production functions called without explicit arguments.
// Mock in the audit process only; the original policy uses seededRandom(13) for pulls.
let seed=20261230;
let sec=0;
globalThis.__w1aClock = (s) => { sec=s; };
globalThis.__w1aSeed = () => { seed=20261230; };
Date.now = () => Date.UTC(2026,0,5)+Math.round(sec*1000);
Math.random = () => ((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);

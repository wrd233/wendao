// Build the actual Store three ways. No checkout file is edited; the interception exists only
// in a temporary module compiled for this experiment. The hash fence must fail on a new Store.
import {build} from 'esbuild';
import {readFileSync, mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
export const root=fileURLToPath(new URL('../../../',import.meta.url));
export const h=b=>createHash('sha256').update(b).digest('hex');
export const storePath=resolve(root,'src/store/worldStore.ts');
export const storeHash='2c7196be7407c68506a28067f3df1d3b28c990823782c32a9e9a2808f7635416';
const target='const next = recordMasterVictory(state, masterId, signed);';
export function replaceStore(src,policy,seed=822) {
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('invalid seed');
  if(!['existing','direct','encounter'].includes(policy))throw Error('unknown economy policy');
  if(h(src)!==storeHash || src.split(target).length!==2)throw Error('economy-lab: wrong Store seam');
  if(policy==='existing')return src;
  const start=src.indexOf('  createMasterDuel: (masterId, options, pacts = []) => {');
  const end=src.indexOf('  createSchoolDuel:',start);
  if(start<0||end<0)throw Error('master duel ingress changed');
  const site=src.slice(start,end)
    .replace('return new (duels().DuelEngine)(ARENA_MASTER_MAP[masterId], stats, {',
      'let opening = null; const duel = new (duels().DuelEngine)(ARENA_MASTER_MAP[masterId], stats, {')
    .replace("if (result === 'victory') current.recordMasterVictory(masterId, activePacts);",
      "if (result === 'victory') { const prior = observedOpening; try { observedOpening = opening; current.recordMasterVictory(masterId, activePacts); } finally { observedOpening = prior; } }")
    .replace('    });\n  },','    });\n    const step = duel.step.bind(duel); duel.step = () => { step(); const first = duel.getHud().charging; if (first) { opening = first; duel.step = step; } }; return duel;\n  },');
  if(!site.includes('return duel;') || !site.includes('observedOpening = opening'))throw Error('observer hook changed');
  const source=src.slice(0,start)+site+src.slice(end);
  return "import { settleBattleReward } from '../engine/battleRewards/index'; let observedOpening = null;\n"+source.replace(target,
    'const next = settleBattleReward(state,{masterId,pacts:signed,observedOpening},'+JSON.stringify(policy)+',(Math.imul(state.reincarnationCount+1,2654435761)^Math.imul(state.ascensionCount+1,2246822519)^Array.from(masterId).reduce((n,c)=>Math.imul(n,33)^c.charCodeAt(0),'+seed+'))>>>0).patch;');
}
const contents=Object.entries({
  'src/store/useGameStore':'useGameStore as store','src/store/saveSession':'saveSession',
  'src/engine/saveEngine':'createInitialState,encodeSave,serializeSave,parseSave,SCHEMA_VERSION,SAVE_KEY',
  'src/engine/towerInk':'createArena,stepArena,queueInput,inkResult,runInkDuel',
  'src/engine/towerFusion':'makeHordeSetup','src/engine/gearSetEngine':'equipRelicSlot',
  'src/engine/offlineEngine':'calculateOfflineProgress','src/engine/equipmentCollection':'collectRelics',
  'src/engine/battleRewards':'settleBattleReward,previewBattleReward,replayBattleRewards',
  'src/engine/gachaEngine':'grantTreasure','src/engine/curatedPickEngine':'CURATED_OPTION_MAP,queueCuratedPick,resolveCuratedPick',
  'src/engine/treasurePreview':'previewCuratedOption','src/engine/loadoutPreview':'previewLoadout',
  'src/engine/lootReceipt':'readLootReceipt,readTowerSettlement,readOfflineLoot','src/engine/arenaRules':'duelPrimaryStyle,duelPlayerStats,recordMasterVictory',
  'src/data/arena':'ARENA_MASTER_MAP','src/utils/random':'seededRandom','src/engine/modifierEngine':'computeDerivedStats',
  'src/data/relicsAndTechniques':'RELICS,RELIC_MAP','src/data/realms':'REALMS','docs/development/V8-21B/fixtures/browser-inputs':'browserInputs,fixtureTime'
}).map(([path,items])=>"export {"+items+"} from './"+path+"';").join('\n');
export async function lab(policy='existing',dir=mkdtempSync(join(tmpdir(),'wendao-economy-mod-'))){
  const outfile=join(dir,policy+'.cjs');
  const src=readFileSync(storePath,'utf8');
  const replaced=replaceStore(src,policy);
  const result=await build({absWorkingDir:root,stdin:{contents,resolveDir:root},outfile,bundle:true,platform:'node',
    define:{'process.env.NODE_ENV':'"production"'},format:'cjs',write:false,
    plugins:[{name:'isolated-world',setup(b){b.onLoad({filter:/[/\\]store[/\\]worldStore\.ts$/},args=>{
      if(args.path!==storePath)throw Error('other Store');return {contents:replaced,loader:'ts',resolveDir:resolve(root,'src/store')};
    });}}]});
  writeFileSync(outfile,result.outputFiles[0].contents);
  // CJS wrapped by esbuild is exposed as default.
  return (await import(outfile)).default;
}

// Deliberately conservative: only the chosen form, presence of a distinct native on-hit family,
// or a real sword-spirit companion. A higher attack/rank or a favored (not selected) form alone
// is never called a different attack. This may undercount fine-grained animation differences.
export const patternOf = setup => JSON.stringify([setup.form,setup.stance,
  Object.entries(setup.mechanisms ?? {}).filter(([,rank])=>rank>0).map(([id])=>id).sort(),
  Boolean(setup.natalSpirit)]);

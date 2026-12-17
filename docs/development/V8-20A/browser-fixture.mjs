// Isolated V21 saves, based on bytes a newly opened production page writes.
// Do not grant early access to a feature by editing unlockedSystems alone.
import assert from 'node:assert/strict';
import { hash, mainKey, now } from '../V8-13A/browser-profile.mjs';

const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining laws'.split(' ');
const channels = 'dantian qi_1 qi_2 sword_1 sword_2 spirit_1 spirit_2 small_cycle mingmen taiyin_hand yangming_hand taiyin_foot yangming_foot shaoyin jueyin chong_dai yang_qiao yin_wei great_cycle'.split(' ');
const talents = 'path_breath path_foundation path_core path_soul path_deity path_void path_concord path_heaven sword_pair sword_warmth sword_break'.split(' ');
const cores = ['sword_core', 'alchemy_core', 'cave_core', 'body_core', 'thunder_core'];
const tiers = { gear_soul: 7, talent_sovereign: 4, meridian_innate: 4 };
const laws = ['double_pupil', 'inverted_elements', 'reverse_venom'];
const marks = ['lake', 'echo', 'heart'];

function fixture(blank, lane) {
  assert.deepEqual([blank.schemaVersion, blank.realmIndex, blank.ownedRelics], [21, 0, ['relic_wooden_sword']]);
  if (lane === 'assets') {
    // A separate regression probe, not included in the paired density counts:
    // keep equipment and studies, but remove both current and historic rank.
    return Object.assign(fixture(blank,'high'), {
      daoTiers:{}, everDaoTiers:{}, awakenedSingularities:[], everAwakenedSingularities:[],
      activeSingularities:[], daoEvidence:{}, daoClues:[], swordTrials:blank.swordTrials, equippedGrimoire:[],
    });
  }
  const s = structuredClone(blank);
  s.towerAuto.enabled = false;
  s.alchemy.autoCraft = false;
  const [realmIndex, len] = { low: [1, 3], lowgear: [2,4], lowstar: [5, 12], high: [10, 15] }[lane];
  const opened = systems.slice(0, len);
  Object.assign(s, {
    realmIndex, lastSavedAt: now, soundEnabled: false, sceneIntrosSeen: opened, unlockedSystems: opened,
    qi: 240, spirit: 140, spiritStones: 500, caveLeylines: [], logs: [], mainQuest: { meditate: 1 },
  });
  if (lane === 'lowstar') Object.assign(s, { talentPoints: 10, talentPointsEarned: 10, spirit: 2000 });
  if (lane === 'low') return Object.assign(s,{ sceneIntrosSeen:opened.filter(id=>id!=='gear') });
  if (lane === 'lowstar') return Object.assign(s, { unlockedMeridians:channels.slice(0,8) });
  const heavy='relic_iron_cleaver';
  s.ownedRelics.push(heavy);
  s.historicalRelics.push(heavy);
  s.relicStars[heavy]=1;
  s.relicSpiritExp[heavy]=0;
  if (lane==='lowgear') return Object.assign(s,{
    unlockedMeridians:channels.slice(0,8), daoTiers:{gear_soul:1}, everDaoTiers:{gear_soul:1},
  });
  const sword = 'relic_cloud_sword';
  const slots = { weapon:sword, armor:'relic_qingming_robe', artifact:'relic_qingming_case', ornament:'relic_qingming_mark', natal:null };
  const worn = Object.values(slots).filter(Boolean);
  for (const id of worn) {
    s.ownedRelics.push(id);
    s.historicalRelics.push(id);
    s.relicStars[id] = 5;
    s.relicSpiritExp[id] = 1000;
  }
  return Object.assign(s, {
    qi: 14800000, spirit: 24000, spiritStones: 1080000, relicEssence: 8000, starDust: 800, daoEssence: 600,
    daoTiers: tiers, everDaoTiers: tiers, lifeDoctrine: 'sword', bestTowerWave: 100, towerPeakWave: 100, towerRewardWave: 100,
    awakenedSingularities: Object.keys(tiers), everAwakenedSingularities: Object.keys(tiers), activeSingularities: ['gear_soul'],
    equippedBySlot: slots, equippedRelics: worn, natalWeaponId: sword, weaponForgeTier: { [sword]: 3 },
    tamedSwordSpirits: ['blood'], boundSwordSpirits: { [sword]: 'blood' },
    swordTrials: {...s.swordTrials,tombCleared:6}, swordGrimoire: marks, equippedGrimoire: marks, talentPoints: 80, talentPointsEarned: 100,
    unlockedTalents: talents, talentRanks: Object.fromEntries(talents.map(id => [id, 1])),
    ownedStarCores: cores, starCoreSockets: [...cores,null],
    learnedLaws: laws, equippedLaws: laws, unlockedMeridians: channels, bodyTemperExp: 250000,
    meridianOverclockLevel: 12, greaterMeridianRoute: 'sword',
    daoClues: ['cave','alchemy','combat'].map(source => ({ dao:'meridian_innate', verified:true, source })),
    daoEvidence: { verifiedLaws:[laws[0],laws[1]], selectedMeridianRoute:'sword', usedMeridianRoutes:['sword','gathering','body'] },
  });
}

export async function importSave(io, lane, origin) {
  const { page, use, at, hub, main } = io;
  await page.goto(origin);
  await hub();
  await page.waitForFunction(k => !!localStorage.getItem(k), mainKey);
  const input = fixture(await main(), lane);
  const raw = JSON.stringify(input);
  await use('[aria-label="存档与设置"]');
  await use('[data-save-tab=local]');
  await at('#save-import').fill(raw);
  await use(page.getByRole('button', { name: '导入并替换当前进度', exact: true }));
  await at('dialog[data-sheet="shell:save"]').waitFor({ state: 'detached' });
  await hub();
  const saved = await main();
  const identity = ({schemaVersion,realmIndex,daoTiers,unlockedSystems,unlockedMeridians,ownedStarCores,equippedLaws,natalWeaponId,equippedGrimoire}) =>
    ({schemaVersion,realmIndex,daoTiers,unlockedSystems,unlockedMeridians,ownedStarCores,equippedLaws,natalWeaponId,equippedGrimoire});
  assert.deepEqual(identity(saved), identity(input));
  io.step('import', { sha256: hash(raw), ...identity(saved) });
  return async () => {
    await page.reload();
    await hub();
    const again = await main();
    assert.deepEqual(identity(again), identity(input));
    io.step('reload', { identity: hash(JSON.stringify(identity(again))) });
  };
}

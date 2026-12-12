// Disposable import codes, no access to the browser's storage.
import { createServer } from 'vite';

const mode = process.argv[2] ?? 'mid';
if (!['mid', 'high', 'poor', 'auto'].includes(mode)) throw Error('mid | high | poor | auto');
const vite = await createServer({
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { REALMS } = await vite.ssrLoadModule('/src/data/realms.ts');
  const { createInitialState, serializeSave, encodeSave, decodeSave } =
    await vite.ssrLoadModule('/src/engine/saveEngine.ts');
  const { ALL_MERIDIANS } = await vite.ssrLoadModule('/src/data/meridians.ts');
  const { TALENT_NODES } = await vite.ssrLoadModule('/src/data/talents.ts');
  const { unlockTalent, saveTalentPreset } = await vite.ssrLoadModule('/src/engine/talentEngine.ts');
  const high = mode === 'high';
  const realmIndex = high ? 10 : 5;
  const state = createInitialState();
  const points = high ? 96 : mode === 'poor' ? 0 : 35;
  Object.assign(state, {
    realmIndex,
    unlockedSystems: REALMS[realmIndex].unlocksSystems,
    sceneIntrosSeen: REALMS[realmIndex].unlocksSystems,
    tracking: 'off',
    soundEnabled: false,
    qi: mode === 'poor' ? 0 : 30000,
    spirit: 100,
    talentPoints: points,
    talentPointsEarned: points,
  });
  state.alchemy.autoCraft = mode === 'auto';
  state.herbs.green_spirit_grass = mode === 'poor' ? 0 : 50;
  if (mode === 'auto') state.daoUpgrades.dao_auto_meridian = 1;
  if (high) {
    state.herbs.snowbell = 3;
    Object.assign(state, {
      daoTiers: { ...state.daoTiers, meridian_innate: 3, talent_sovereign: 3, alchemy_sage: 3 },
      unlockedMeridians: ALL_MERIDIANS.map((n) => n.id),
      meridianOverclockLevel: 5,
      spiritFires: ['lotus', 'nether'],
      discoveredSpiritFires: ['lotus', 'nether'],
      spiritFire: 'lotus',
    });
    for (const branch of ['path', 'sword', 'cave', 'alchemy', 'thunder', 'hybrid']) {
      for (const node of TALENT_NODES.filter((n) => n.branch === branch)) {
        for (let i = 0; i < node.maxRank; i++) Object.assign(state, unlockTalent(state, node.id));
      }
      if (branch === 'sword') Object.assign(state, saveTalentPreset(state, 0, '一剑'));
    }
  }
  const code = encodeSave(serializeSave(state));
  if (decodeSave(code)?.realmIndex !== realmIndex) throw Error('无法还原');
  console.log(code);
} finally {
  await vite.close();
}

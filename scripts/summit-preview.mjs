// Print a disposable import code. Never read or write the player's browser storage.
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { REALMS, IMMORTAL_REALM_INDEX } = await vite.ssrLoadModule('/src/data/realms.ts');
  const { createInitialState, serializeSave, encodeSave, decodeSave } = await vite.ssrLoadModule('/src/engine/saveEngine.ts');
  const realmIndex = Number(process.argv[2]);
  const realm = REALMS[realmIndex];
  if (!realm) throw new Error(REALMS.map(r => r.index + ' ' + r.name).join('\n'));
  const state = createInitialState();
  const code = encodeSave(serializeSave({
    ...state, realmIndex, unlockedSystems: realm.unlocksSystems,
    ascensionCount: Number(realmIndex === IMMORTAL_REALM_INDEX),
    ownedRelics: [...state.ownedRelics, 'relic_iron_cleaver'],
    tracking: 'off', soundEnabled: false,
  }));
  if (decodeSave(code)?.realmIndex !== realmIndex) throw new Error('测试档未能还原');
  console.log(code);
} finally {
  await vite.close();
}

declare const __G14_PRIVATE_ORIGIN__: boolean
const mount = document.getElementById('sect')!
if (typeof __G14_PRIVATE_ORIGIN__ === 'undefined' || !__G14_PRIVATE_ORIGIN__) {
  mount.textContent = '请从独立试玩入口打开：node tools/rebuild-sect/run.mjs preview'
} else {
  void Promise.all([import('react'), import('react-dom/client'), import('../../src/rebuild/features/sect')])
    .then(([react, client, mod]) => {
      const tab = mod.sectTabs.find(k => k === location.hash.slice(1))
      client.createRoot(mount).render(react.createElement(mod.SectFeature, {
        initialTab: tab, onTabChange: page => history.replaceState(null, '', '#' + page),
      }))
    })
}
export {}

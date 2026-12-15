declare const __G11_PRIVATE_ORIGIN__: boolean

const container = document.getElementById('cultivation')!
// A URL opened on the classic Vite origin must never initialize a world.
if (typeof __G11_PRIVATE_ORIGIN__ === 'undefined' || !__G11_PRIVATE_ORIGIN__) {
  container.textContent = '请从独立预览进入：node tools/rebuild-cultivation/run.mjs preview'
} else {
  void Promise.all([
    import('react'), import('react-dom/client'), import('../../src/rebuild/features/cultivation'),
  ]).then(([{ createElement }, { createRoot }, { CultivationFeature }]) => {
    createRoot(container).render(createElement(CultivationFeature))
  })
}
export {}

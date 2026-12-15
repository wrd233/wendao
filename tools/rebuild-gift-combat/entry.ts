declare const __WENDAO_G89_ISOLATED__: boolean

// Opening this file through the classic Vite service must not initialize a world.
if (typeof __WENDAO_G89_ISOLATED__ !== 'undefined' && __WENDAO_G89_ISOLATED__) {
  void Promise.all([import('react'), import('react-dom/client'), import('./client')])
    .then(([{ createElement }, { createRoot }, { Scrolls }]) => {
      createRoot(document.getElementById('scrolls')!).render(createElement(Scrolls))
    })
} else {
  document.getElementById('scrolls')!.textContent = '请使用独立入口：node tools/rebuild-gift-combat/run.mjs preview'
}

declare const __WENDAO_G17_ISOLATED__: boolean

// The default server must never open the mature game's IndexedDB.
if (typeof __WENDAO_G17_ISOLATED__ !== 'undefined' && __WENDAO_G17_ISOLATED__) {
  void import('./start')
} else {
  document.getElementById('root')!.textContent =
    '问鼎长生录须独立运行。请用 node tools/rebuild-ui/run.mjs dev 打开专用网址。'
}

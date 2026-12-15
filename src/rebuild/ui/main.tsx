declare const __WENDAO_G10_ISOLATED__: boolean

// The default server must never open the mature game's IndexedDB.
if (typeof __WENDAO_G10_ISOLATED__ !== 'undefined' && __WENDAO_G10_ISOLATED__) {
  void import('./start')
} else {
  document.getElementById('root')!.textContent =
    '芦津一夜须独立运行。请用 node tools/rebuild-ui/run.mjs dev 打开专用网址。'
}

declare const __WENDAO_G06_ISOLATED__: boolean

// Only the dedicated tool defines the flag. In particular, visiting this file
// through the default Vite server must not even initialise the demo adapter.
if (typeof __WENDAO_G06_ISOLATED__ !== 'undefined' && __WENDAO_G06_ISOLATED__) {
  void import('./start')
} else {
  document.getElementById('root')!.textContent =
    '芦津演示须独立运行。请用 node tools/rebuild-ui/run.mjs dev 打开专用网址。'
}

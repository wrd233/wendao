declare const __G13_PRIVATE_ORIGIN__: boolean

const host = document.getElementById('g13')!
// The classic dev server can also serve source files. Do not touch its origin.
if (typeof __G13_PRIVATE_ORIGIN__ === 'undefined' || !__G13_PRIVATE_ORIGIN__) {
  host.textContent = '请从独立试玩入口进入：node tools/rebuild-cave/run.mjs preview'
} else {
  void import('../../src/rebuild/features/cave').then(({ startCave }) => startCave(host))
}
export {}

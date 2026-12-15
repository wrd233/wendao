import { parseArgs } from 'node:util'
import { buildPage, dev, preview } from './server.mjs'

const { positionals, values: { port } } = parseArgs({
  options: { port: { type: 'string' } }, allowPositionals: true,
})
const [mode] = positionals
if (positionals.length !== 1 || !['dev', 'build', 'preview'].includes(mode) ||
    (mode === 'build' && port !== undefined)) {
  throw Error('node tools/rebuild-tower/run.mjs build | dev [--port 48211] | preview [--port 48212]')
}

if (mode === 'build') {
  await buildPage()
} else {
  const target = Number(port ?? (mode === 'dev' ? 48211 : 48212))
  if (!Number.isInteger(target) || target < 1 || target > 65535 ||
      [4173, 5173, 47061, 47062, 48089, 48090].includes(target)) {
    throw Error('请选用独占空闲端口，不与经典版、芦津或双卷共用存储域。')
  }
  const server = mode === 'dev' ? await dev(target) : await preview(await buildPage(), target)
  process.once('SIGINT', server.close)
  process.once('SIGTERM', server.close)
  console.log('塔中三路 · ' + mode + ' ' + server.url + '（仅限回环，Ctrl+C 停止）')
}

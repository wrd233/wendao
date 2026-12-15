import { parseArgs } from 'node:util'
import { buildPage, dev, preview } from './server.mjs'

const { positionals, values } = parseArgs({ options: { port: { type: 'string' } }, allowPositionals: true })
const [mode] = positionals
if (positionals.length !== 1 || !['dev', 'preview', 'build'].includes(mode) ||
    (mode === 'build' && values.port !== undefined)) {
  throw Error('node tools/rebuild-world/run.mjs build | dev [--port 48611] | preview [--port 48612]')
}
if (mode === 'build') await buildPage()
else {
  const port = Number(values.port ?? (mode === 'dev' ? 48611 : 48612))
  if (!Number.isInteger(port) || port <= 0 || port > 65535 ||
      [4173, 5173, 47061, 47062, 48089, 48090, 48211, 48212].includes(port)) {
    throw Error('请选择独占空闲端口，不与经典版或其他试卷共用存储域。')
  }
  const server = mode === 'dev' ? await dev(port) : await preview(await buildPage(), port)
  process.once('SIGTERM', server.close)
  process.once('SIGINT', server.close)
  console.log('九州行记 · ' + mode + ' ' + server.url + '（仅限回环，Ctrl+C 停止）')
}

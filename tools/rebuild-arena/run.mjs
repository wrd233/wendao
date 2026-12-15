import { parseArgs } from 'node:util'
import { buildPage, dev, preview } from './server.mjs'

const { values, positionals } = parseArgs({ options: { port: { type: 'string' } }, allowPositionals: true })
const [mode] = positionals
if (positionals.length !== 1 || !['build', 'preview', 'dev'].includes(mode) ||
    (mode === 'build' && values.port !== undefined)) {
  throw Error('node tools/rebuild-arena/run.mjs build | dev [--port 48811] | preview [--port 48812]')
}
if (mode === 'build') await buildPage()
else {
  const port = Number(values.port ?? (mode === 'dev' ? 48811 : 48812))
  if (!Number.isInteger(port) || port < 1 || port > 65535 || [4173, 5173].includes(port)) {
    throw Error('请指定空闲端口，不复用默认入口。')
  }
  const server = mode === 'dev' ? await dev(port) : await preview(await buildPage(), port)
  process.once('SIGINT', server.close)
  process.once('SIGTERM', server.close)
  console.log('千层试锋 · ' + mode + ' ' + server.url + ' （仅限回环，Ctrl+C 停止）')
}

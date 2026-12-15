import { parseArgs } from 'node:util'
import { buildPage, dev, preview } from './server.mjs'

const { positionals, values } = parseArgs({ allowPositionals: true, options: { port: { type: 'string' } } })
const [task] = positionals
if (positionals.length !== 1 || !['build', 'dev', 'preview'].includes(task) ||
  (task === 'build' && values.port !== undefined)) {
  throw Error('用法：node tools/rebuild-sect/run.mjs build | dev [--port 48141] | preview [--port 48142]')
}
if (task === 'build') {
  await buildPage()
} else {
  const port = Number(values.port ?? (task === 'dev' ? 48141 : 48142))
  if (!Number.isInteger(port) || port < 1 || port > 65535 ||
    [4173, 5173, 47061, 47062, 48089, 48090, 48111, 48112].includes(port)) {
    throw Error('请选择本试玩独占端口，勿与旧版共用档域。')
  }
  const service = task === 'dev' ? await dev(port) : await preview(await buildPage(), port)
  const exit = async () => {
    process.off('SIGINT', exit)
    process.off('SIGTERM', exit)
    await service.close()
  }
  process.once('SIGINT', exit)
  process.once('SIGTERM', exit)
  console.log('芦津别卷：' + service.url + '（独立回环端口，Ctrl+C 停止）')
}

import { parseArgs } from 'node:util'
import { buildPage, dev, preview } from './server.mjs'

const { positionals, values } = parseArgs({
  allowPositionals: true, options: { port: { type: 'string' } },
})
const [task] = positionals
if (positionals.length !== 1 || !['dev', 'build', 'preview'].includes(task) ||
  (task === 'build' && values.port !== undefined)) {
  throw Error('用法：node tools/rebuild-cultivation/run.mjs build | dev [--port 48111] | preview [--port 48112]')
}
if (task === 'build') {
  await buildPage()
} else {
  const port = Number(values.port ?? (task === 'dev' ? 48111 : 48112))
  const taken = [4173, 5173, 47061, 47062, 48089, 48090]
  if (!Number.isInteger(port) || port < 1 || port > 65535 || taken.includes(port)) {
    throw Error('请给出空闲独占端口，勿与经典版或其他试玩页共用档域。')
  }
  const service = task === 'dev' ? await dev(port) : await preview(await buildPage(), port)
  const stop = async () => {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
    await service.close()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  console.log('一息一世 · ' + task + '：' + service.url + '（仅限本机，Ctrl+C 停止）')
}

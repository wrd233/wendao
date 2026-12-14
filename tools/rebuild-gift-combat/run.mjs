import { parseArgs } from 'node:util'
import { buildPage, dev, preview } from './server.mjs'

const { positionals, values } = parseArgs({ allowPositionals: true, options: { port: { type: 'string' } } })
const [action] = positionals
if (positionals.length !== 1 || !['dev', 'build', 'preview'].includes(action) ||
    (action === 'build' && values.port !== undefined)) {
  throw new Error('node tools/rebuild-gift-combat/run.mjs build | dev [--port 48089] | preview [--port 48090]')
}

if (action === 'build') {
  await buildPage()
} else {
  const port = Number(values.port ?? (action === 'dev' ? 48089 : 48090))
  if (!Number.isInteger(port) || port < 1 || port > 65535 || [4173, 5173, 47061, 47062].includes(port)) {
    throw new Error('请提供独占空闲端口，避免与经典版、G06 共享存档域。')
  }
  const service = action === 'dev' ? await dev(port) : await preview(await buildPage(), port)
  const stop = async () => {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
    await service.close()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  console.log('芦津双卷 · ' + action + '：' + service.url + '（仅限本机，Ctrl+C 停止）')
}

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { buildProduction, dev } from './demo.mjs'

const [mode, ...args] = process.argv.slice(2)
const usage = '用法：node tools/rebuild-production/run.mjs dev [--port 47071] | build'
if (mode === 'build' && !args.length) {
  const { outDir, entry, modules } = await buildProduction()
  console.log('独立生产构建：' + outDir + '\n入口：' + join(outDir, entry) + '\n模块审计通过：' + modules.length)
} else if (mode === 'dev') {
  assert(!args.length || (args.length === 2 && args[0] === '--port' && /^\d+$/.test(args[1])), usage)
  const port = Number(args[1] ?? 47071)
  assert(port > 0 && port <= 65535, '无效端口')
  const host = await dev(port)
  console.log('独立开发页：' + host.url + '（Ctrl+C 停止）')
  process.once('SIGINT', host.close)
  process.once('SIGTERM', host.close)
} else {
  throw Error(usage)
}

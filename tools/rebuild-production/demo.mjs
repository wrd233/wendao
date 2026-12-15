import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { build } from 'vite'

const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const entry = 'tools/rebuild-production/index.html'
export async function temporary(label) {
  const parent = await realpath(tmpdir())
  const rel = relative(root, parent)
  assert(rel === '..' || rel.startsWith('..' + sep), 'TMPDIR 必须在项目外')
  return mkdtemp(resolve(parent, 'wendao-g07-' + label + '-'))
}

async function buildProduction() {
  const outDir = await temporary('build')
  const bundle = await build({
    root, configFile: false, envFile: false, publicDir: false, logLevel: 'warn',
    plugins: [react()], define: { __G07_ONLY__: 'true' },
    build: { emptyOutDir: false, outDir, rollupOptions: { input: resolve(root, entry) } },
  })
  const modules = bundle.output.flatMap(item => Object.keys(item.modules ?? {})).map(id => relative(root, id))
  const game = modules.filter(id => id.startsWith('src/'))
  assert(game.every(id => /^src\/(game\/(production|contracts|assets|time)|rebuild\/(runtime|storage))\//.test(id)),
    '不允许载入经典版、演示或其他执行线')
  for (const name of ['game/production', 'game/contracts', 'game/assets', 'game/time', 'rebuild/runtime', 'rebuild/storage']) {
    assert(game.some(id => id.startsWith('src/' + name + '/')), '未接入 ' + name)
  }
  const files = await Promise.all(bundle.output.map(async item => [
    '/' + item.fileName,
    await readFile(resolve(outDir, item.fileName)),
  ]))
  return { outDir, files: new Map(files), modules: game.sort() }
}

export async function serve(port = 0) {
  const { outDir, files, modules } = await buildProduction()
  const host = '127.0.0.1'
  const mime = { '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.html': 'text/html' }
  const server = createServer((req, res) => {
    const path = req.url === '/' ? '/' + entry : req.url
    const bytes = files.get(path)
    const type = mime[extname(path)]
    if (req.headers.host !== host + ':' + server.address().port || !bytes || !type || req.method !== 'GET') {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Length': bytes.length })
    res.end(bytes)
  })
  server.listen({ port, host, exclusive: true })
  await once(server, 'listening')
  const url = 'http://' + host + ':' + server.address().port + '/'
  const close = () => new Promise((ok, fail) => server.close(error => error ? fail(error) : ok()))
  return { outDir, modules, url, close }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const flag = process.argv.indexOf('--port')
  const port = flag === -1 ? 0 : Number(process.argv[flag + 1])
  assert(Number.isInteger(port) && port >= 0 && port <= 65535, '无效端口')
  const host = await serve(port)
  console.log('独立生产预览：' + host.url + '\n临时构建：' + host.outDir)
  process.once('SIGINT', host.close)
  process.once('SIGTERM', host.close)
}

import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { build, createServer as viteServer } from 'vite'

const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const entry = 'tools/rebuild-production/index.html'
const domains = [
  'game/production', 'game/contracts', 'game/assets', 'game/time',
  'rebuild/runtime', 'rebuild/storage', 'rebuild/features/production',
].map(name => 'src/' + name + '/')
function independent() {
  return {
    configFile: false, envFile: false, publicDir: false, logLevel: 'warn',
    plugins: [react({ include: /\.tsx$/ })], define: { __G07_ONLY__: 'true' },
  }
}
export async function temporary(label) {
  const parent = await realpath(tmpdir())
  const rel = relative(root, parent)
  assert(rel === '..' || rel.startsWith('..' + sep), 'TMPDIR 必须在项目外')
  return mkdtemp(resolve(parent, 'wendao-g07-' + label + '-'))
}

export async function dev(port) {
  const directory = resolve(root, 'tools/rebuild-production')
  const cacheDir = await temporary('vite')
  const host = '127.0.0.1'
  const server = await viteServer({
    ...independent(), root: directory, appType: 'mpa', cacheDir,
    server: {
      host, port, strictPort: true, open: false, cors: false,
      fs: {
        strict: true,
        allow: [directory, cacheDir, resolve(root, 'node_modules'), resolve(root, 'public/art/scene-alchemy.jpg'),
          ...domains.map(name => resolve(root, name))],
      },
    },
  })
  async function close() {
    await server.close()
    await rm(cacheDir, { recursive: true, force: true })
  }
  try {
    await server.listen()
    return { url: 'http://' + host + ':' + server.httpServer.address().port + '/', close }
  } catch (error) {
    await close()
    throw error
  }
}

export async function buildProduction() {
  const outDir = await temporary('build')
  const bundle = await build({
    ...independent(), root,
    build: { emptyOutDir: false, outDir, rollupOptions: { input: resolve(root, entry) } },
  })
  const modules = bundle.output.flatMap(item => Object.keys(item.modules ?? {}))
    .map(id => relative(root, id).split(sep).join('/'))
  const game = modules.filter(id => id.startsWith('src/'))
  assert(game.every(id => domains.some(name => id.startsWith(name))),
    '不允许载入经典版、演示或其他执行线')
  for (const name of domains) {
    assert(game.some(id => id.startsWith(name)), '未接入 ' + name)
  }
  const files = await Promise.all(bundle.output.map(async item => [
    '/' + item.fileName,
    await readFile(resolve(outDir, item.fileName)),
  ]))
  return { outDir, entry, files: new Map(files), modules: game.sort() }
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
  const close = async () => {
    await new Promise((ok, fail) => server.close(error => error ? fail(error) : ok()))
    await rm(outDir, { recursive: true, force: true })
  }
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

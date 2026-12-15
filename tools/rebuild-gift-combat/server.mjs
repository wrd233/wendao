import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { build, createServer as viteServer, normalizePath } from 'vite'

const repo = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const host = '127.0.0.1'
const folder = 'tools/rebuild-gift-combat/'
const home = '/' + folder
const html = folder + 'index.html'
const input = join(repo, html)
const roots = [
  folder, 'src/rebuild/features/combat/', 'src/rebuild/features/gift/',
  'src/rebuild/runtime/', 'src/rebuild/storage/', 'src/game/contracts/',
  'src/game/assets/', 'src/game/relationships/', 'src/game/combat/',
]
const inScope = file => roots.some(root => file.startsWith(root)) ||
  /^public\/art\/[\w./-]+\.(webp|png|jpe?g|svg)$/.test(file)

export async function temporary(label) {
  const parent = await realpath(tmpdir())
  const path = relative(repo, parent)
  assert(isAbsolute(path) || path === '..' || path.startsWith('..' + sep), '请将 TMPDIR 设到仓库外')
  return mkdtemp(join(parent, 'wendao-g89-' + label + '-'))
}

const options = {
  root: repo, base: '/', configFile: false, envFile: false, publicDir: false, appType: 'mpa',
  logLevel: 'warn', define: { __WENDAO_G89_ISOLATED__: 'true' }, optimizeDeps: { entries: [input] },
}

const name = id => normalizePath(id).replaceAll(normalizePath(repo) + '/', '').replaceAll('\0', '')

// Inspect resolved modules, including dynamic imports and modules dropped from chunks.
function boundary(graph) {
  return {
    name: 'gift-combat-boundary',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const module = this.getModuleInfo(id)
        const file = name(id)
        const source = file.split('?')[0]
        const virtual = id.startsWith('\0') && !isAbsolute(source) && !source.startsWith('src/')
        assert(!module.isExternal && (inScope(source) || source.startsWith('node_modules/') || virtual),
          '越界导入：' + file)
        assert(!/\.test\.[jt]sx?$|\.csv$/.test(source), '不可运行测试或参考向量：' + file)
        graph.push({ file, imports: [...module.importedIds, ...module.dynamicallyImportedIds].map(name).sort() })
      }
      graph.sort((a, b) => a.file.localeCompare(b.file))
      for (const root of roots) assert(graph.some(item => item.file.startsWith(root)), '缺少模块：' + root)
    },
  }
}

export async function buildPage() {
  // The project's base tsconfig only includes src; the shell must be checked too.
  execFileSync(process.execPath, [join(repo, 'node_modules/typescript/bin/tsc'), '-p', join(repo, folder)],
    { cwd: repo, stdio: 'inherit' })
  const work = await temporary('build')
  const outDir = join(work, 'page')
  const graph = []
  const bundle = await build({
    ...options, plugins: [react(), boundary(graph)],
    build: { outDir, emptyOutDir: false, rollupOptions: { input } },
  })
  const files = bundle.output.map(item => item.fileName)
  assert(files.includes(html) && files.every(file => file === html || file.startsWith('assets/')),
    '入口或资源路径异常')
  await writeFile(join(work, 'graph.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('双卷构建与依赖图：' + work)
  return { outDir, files, graph }
}

function reject(res) {
  res.writeHead(404)
  res.end('Not found')
}

const types = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.woff2': 'font/woff2',
}

// Serve a fixed in-memory manifest, never a fallback or the repository tree.
export async function preview({ outDir, files }, port = 0) {
  const routes = new Map()
  for (const file of files) {
    const mime = types[extname(file)]
    assert(mime, '未知资源：' + file)
    routes.set('/' + file, { bytes: await readFile(join(outDir, file)), mime })
  }
  routes.set(home, routes.get('/' + html))
  const server = createServer((request, response) => {
    const resource = routes.get(request.url.split('?')[0])
    if (!resource || request.headers.host !== host + ':' + server.address().port ||
      !['GET', 'HEAD'].includes(request.method)) return reject(response)
    response.writeHead(200, {
      'Content-Type': resource.mime, 'Content-Length': resource.bytes.length, 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
    })
    response.end(request.method === 'GET' ? resource.bytes : undefined)
  })
  server.listen({ host, port, exclusive: true })
  await once(server, 'listening')
  return {
    url: 'http://' + host + ':' + server.address().port + home,
    async close() {
      const done = once(server, 'close')
      server.close()
      server.closeAllConnections()
      await done
    },
  }
}

export async function dev(port) {
  const cacheDir = join(await temporary('dev'), 'node_modules', '.vite')
  const fs = path => '/@fs/' + normalizePath(path).replace(/^\//, '') + '/'
  const vendor = ['/node_modules/', fs(cacheDir), fs(join(repo, 'node_modules'))]
  const guard = {
    name: 'gift-combat-dev-only',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let path
        try { path = decodeURIComponent(req.url.split('?')[0]) } catch { return reject(res) }
        if (path.includes('..') || path.includes('%') || path.includes('\\')) return reject(res)
        if (inScope(path.slice(1)) || vendor.some(prefix => path.startsWith(prefix)) ||
          ['/@vite/client', '/@react-refresh', '/@vite/env'].includes(path)) return next()
        reject(res)
      })
    },
  }
  const server = await viteServer({
    ...options, cacheDir, plugins: [guard, react()],
    server: { host, port, strictPort: true, open: false, cors: false, fs: { strict: true, allow: [repo, cacheDir] } },
  })
  try {
    await server.listen()
    return { url: 'http://' + host + ':' + port + home, close: () => server.close() }
  } catch (error) {
    await server.close()
    throw error
  }
}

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

export const repo = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const host = '127.0.0.1'
const folder = 'tools/rebuild-cultivation/'
const home = '/' + folder
const html = folder + 'index.html'
const input = join(repo, html)
const production = [
  'src/game/contracts/', 'src/game/time/', 'src/game/assets/',
  'src/game/cultivation/', 'src/game/rebirth/',
  'src/rebuild/runtime/', 'src/rebuild/storage/', 'src/rebuild/features/cultivation/',
]
const inScope = file => file === html || file === folder + 'entry.ts' ||
  (production.some(path => file.startsWith(path)) && /\.(?:tsx?|css)$/.test(file) &&
    !/(?:\.test|\/fixtures|\/expected|\/vectors|\/sample)\.tsx?$/.test(file))

export async function temporary(label) {
  const parent = await realpath(tmpdir())
  const path = relative(repo, parent)
  assert(isAbsolute(path) || path === '..' || path.startsWith('..' + sep), '请将 TMPDIR 设到仓库外')
  return mkdtemp(join(parent, 'wendao-g11-' + label + '-'))
}

const options = {
  root: repo, configFile: false, envFile: false, publicDir: false,
  appType: 'mpa', base: '/', logLevel: 'warn', optimizeDeps: { entries: [input] },
  define: { __G11_PRIVATE_ORIGIN__: 'true' },
}

function name(id) {
  return normalizePath(id).replaceAll(normalizePath(repo) + '/', '').replaceAll('\0', '')
}

// Check the resolved graph (including dynamic imports and tree-shaken files),
// not just the text of the final minified chunk.
function isolate(graph) {
  return {
    name: 'g11-graph',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const file = name(id)
        const source = file.split('?')[0]
        const info = this.getModuleInfo(id)
        const virtual = id.startsWith('\0') && !isAbsolute(source) && !source.startsWith('src/')
        assert(!info.isExternal && (inScope(source) || source.startsWith('node_modules/') || virtual),
          '试玩页越界依赖：' + file)
        graph.push({ file, imports: [...info.importedIds, ...info.dynamicallyImportedIds].map(name).sort() })
      }
      graph.sort((a, b) => a.file.localeCompare(b.file))
      for (const dir of production) {
        assert(graph.some(item => item.file.startsWith(dir)), '缺少依赖：' + dir)
      }
    },
  }
}

export async function buildPage() {
  execFileSync(process.execPath, [join(repo, 'node_modules/typescript/bin/tsc'), '-p', join(repo, folder)],
    { cwd: repo, stdio: 'inherit' })
  const out = await temporary('build')
  const graph = []
  const outDir = join(out, 'site')
  const bundle = await build({
    ...options, plugins: [react(), isolate(graph)],
    build: { outDir, emptyOutDir: false, rollupOptions: { input } },
  })
  const files = bundle.output.map(asset => asset.fileName)
  assert(files.includes(html) && files.every(file => file === html || file.startsWith('assets/')))
  await writeFile(join(out, 'graph.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('G11 独立构建及依赖图：' + out)
  return { outDir, files, graph }
}

function reject(res) {
  res.writeHead(404)
  res.end('Not found')
}

// No directory listings, file reads, dev fallback, or SPA rewrites at request time.
export async function preview({ outDir, files }, port = 0) {
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' }
  const routes = new Map()
  for (const file of files) {
    const mime = types[extname(file)]
    assert(mime, '未知资源：' + file)
    routes.set('/' + file, { mime, bytes: await readFile(join(outDir, file)) })
  }
  routes.set(home, routes.get('/' + html))
  const server = createServer((req, res) => {
    const asset = routes.get(req.url.split('?')[0])
    if (!asset || req.headers.host !== host + ':' + server.address().port ||
      !['GET', 'HEAD'].includes(req.method)) return reject(res)
    res.writeHead(200, {
      'Content-Type': asset.mime, 'Content-Length': asset.bytes.length, 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    })
    res.end(req.method === 'GET' ? asset.bytes : undefined)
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
  const fs = dir => '/@fs/' + normalizePath(dir).replace(/^\//, '') + '/'
  const vendor = ['/node_modules/', fs(cacheDir), fs(join(repo, 'node_modules'))]
  const guard = {
    name: 'g11-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.headers.host !== host + ':' + port) return reject(res)
        let path
        try { path = decodeURIComponent(req.url.split('?')[0]) } catch { return reject(res) }
        if (path.includes('..') || path.includes('%') || path.includes('\\')) return reject(res)
        if (path === home || inScope(path.slice(1)) || vendor.some(prefix => path.startsWith(prefix)) ||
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

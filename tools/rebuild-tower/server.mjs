import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { build, createServer as createVite, normalizePath } from 'vite'

const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const host = '127.0.0.1'
const prefix = 'tools/rebuild-tower/'
const html = prefix + 'index.html'
const input = join(root, html)
const common = {
  root, configFile: false, envFile: false, publicDir: false,
  logLevel: 'warn', appType: 'mpa', base: '/', optimizeDeps: { entries: [input] },
}
const sources = [
  'src/rebuild/features/tower/', 'src/rebuild/runtime/', 'src/rebuild/storage/',
  'src/game/contracts/', 'src/game/assets/', 'src/game/time/', 'src/game/tower/',
  'src/game/treasures/', 'src/game/combat/',
]
const allowed = file => (sources.some(dir => file.startsWith(dir)) && !/\.test\.|\.csv$/.test(file)) ||
  [prefix, html, prefix + 'main.tsx'].includes(file) || file.startsWith('node_modules/')

export async function temporary(kind) {
  const parent = await realpath(tmpdir())
  const path = relative(root, parent)
  assert(isAbsolute(path) || path === '..' || path.startsWith('..' + sep), 'TMPDIR 必须设在仓库外')
  return mkdtemp(join(parent, 'wendao-g12-' + kind + '-'))
}

// Assemble the public domain barrels once under Node 24, without starting a
// development server or registering any loader in the project.
export async function loadDomains() {
  const outDir = await temporary('audit')
  await build({
    ...common,
    build: {
      ssr: join(root, prefix, 'domains.ts'), outDir, emptyOutDir: false, target: 'node24',
      rollupOptions: { output: { entryFileNames: 'domains.mjs', inlineDynamicImports: true } },
    },
  })
  return import(pathToFileURL(join(outDir, 'domains.mjs')).href)
}

export async function buildPage() {
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(root, prefix)],
    { cwd: root, stdio: 'inherit' })
  const work = await temporary('build')
  const outDir = join(work, 'page')
  const graph = []
  const name = id => normalizePath(id).replace(normalizePath(root) + '/', '').replaceAll('\0', '')
  const boundary = {
    name: 'g12-only',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id)
        const file = name(id)
        const path = file.split('?')[0]
        const virtual = id.startsWith('\0') && !isAbsolute(path) && !path.startsWith('src/')
        assert(!info.isExternal && (virtual || allowed(path)), '非本入口模块：' + file)
        graph.push({ file, imports: [...info.importedIds, ...info.dynamicallyImportedIds].map(name).sort() })
      }
      graph.sort((a, b) => a.file.localeCompare(b.file))
      for (const dir of sources) {
        // A type-only reference to G09 is sufficient: the new battle engine must stand alone.
        if (dir !== 'src/game/combat/') assert(graph.some(m => m.file.startsWith(dir)), '缺少接线：' + dir)
      }
    },
  }
  const bundle = await build({
    ...common, plugins: [react(), boundary],
    build: { outDir, emptyOutDir: false, rollupOptions: { input } },
  })
  const files = bundle.output.map(entry => entry.fileName)
  assert(files.includes(html) && files.every(file => file === html || file.startsWith('assets/')))
  await writeFile(join(work, 'graph.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('G12 构建及依赖图：' + work)
  return { outDir, graph, files }
}

function reject(res) {
  res.writeHead(404)
  res.end('Not found')
}

const formats = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2',
}

// Only serve the just-built manifest. There is no directory handler, public
// folder, SPA fallback or shared app; refreshing never opens the classic game.
export async function preview({ outDir, files }, port = 0) {
  const routes = new Map()
  for (const file of files) {
    const type = formats[extname(file)]
    assert(type, '未知资源：' + file)
    routes.set('/' + file, { type, bytes: await readFile(join(outDir, file)) })
  }
  routes.set('/' + prefix, routes.get('/' + html))
  const server = createServer((req, res) => {
    const route = routes.get(req.url.split('?')[0])
    if (!route || req.headers.host !== host + ':' + server.address().port ||
        !['GET', 'HEAD'].includes(req.method)) return reject(res)
    res.writeHead(200, {
      'Content-Type': route.type, 'Content-Length': route.bytes.length, 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
    })
    res.end(req.method === 'GET' ? route.bytes : undefined)
  })
  server.listen({ host, port, exclusive: true })
  await once(server, 'listening')
  return {
    url: 'http://' + host + ':' + server.address().port + '/' + prefix,
    async close() {
      const closed = once(server, 'close')
      server.close()
      server.closeAllConnections()
      await closed
    },
  }
}

export async function dev(port) {
  const cacheDir = join(await temporary('dev'), 'node_modules', '.vite')
  const vendor = [cacheDir, join(root, 'node_modules')].map(path => '/@fs/' + normalizePath(path).replace(/^\//, '') + '/')
  const guard = {
    name: 'g12-local',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let path
        try { path = decodeURIComponent(req.url.split('?')[0]) } catch { return reject(res) }
        if (path.includes('..') || path.includes('%') || path.includes('\\')) return reject(res)
        if (allowed(path.slice(1)) || vendor.some(base => path.startsWith(base)) ||
            ['/@vite/client', '/@vite/env', '/@react-refresh'].includes(path)) return next()
        reject(res)
      })
    },
  }
  const server = await createVite({
    ...common, cacheDir, plugins: [guard, react()],
    server: { host, port, strictPort: true, open: false, cors: false, fs: { strict: true, allow: [root, cacheDir] } },
  })
  try {
    await server.listen()
    return { url: 'http://' + host + ':' + port + '/' + prefix, close: () => server.close() }
  } catch (error) {
    await server.close()
    throw error
  }
}

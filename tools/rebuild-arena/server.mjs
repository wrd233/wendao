import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { build, createServer as createVite, normalizePath } from 'vite'

const host = '127.0.0.1'
const prefix = 'tools/rebuild-arena/'
const page = prefix + 'index.html'
const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const input = join(root, page)
const base = {
  root, configFile: false, envFile: false, publicDir: false, appType: 'mpa', base: '/',
  logLevel: 'warn', optimizeDeps: { entries: [input] },
}

export async function external(label) {
  const dir = await realpath(tmpdir())
  const rel = relative(root, dir)
  assert(rel === '..' || rel.startsWith('..' + sep), 'TMPDIR 必须在仓库外')
  return mkdtemp(join(dir, 'wendao-g18-' + label + '-'))
}

const pure = ['src/game/content/', 'src/rebuild/arena/engine/']
function allowed(file, headless) {
  if (file.includes('..') || file.includes('\\') || /\.(test|spec)\.|\.csv$/i.test(file)) return false
  if (pure.some(dir => file.startsWith(dir))) return true
  if (file === 'src/game/tower/battle-model.ts') return true // G12 五形十势常量
  if (headless) return file === prefix + 'domains.ts' || file === 'src/game/world/map.ts' ||
    /^src\/data\/(?:sect|sectRts|sectRtsMaps|sectRtsDrills|sectRivals|sectRtsRelics|gearSets|relicsAndTechniques)\.ts$/.test(file)
  return file.startsWith('src/rebuild/arena/') || /^node_modules\/(?:react|react-dom|lucide-react|scheduler)\//.test(file) ||
    [page, prefix, prefix + 'main.tsx'].includes(file)
}

// Inspect the entire dependency graph, not just modules that survived tree shaking.
// The Node entry must run without React, a canvas, or reference sheet data.
function graphGuard(graph, headless) {
  const name = id => normalizePath(id).replace(normalizePath(root) + '/', '').replaceAll('\0', '')
  return {
    name: 'g18-boundary',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id)
        const file = name(id)
        const virtual = id.startsWith('\0') && !file.startsWith('/') && !file.startsWith('src/')
        assert(!info.isExternal && (virtual || allowed(file.split('?')[0], headless)), '越界依赖：' + file)
        graph.push({ file, imports: [...info.importedIds, ...info.dynamicallyImportedIds].map(name).sort() })
      }
      graph.sort((a, b) => a.file.localeCompare(b.file))
      for (const dir of pure) assert(graph.some(row => row.file.startsWith(dir)), '未接入 ' + dir)
    },
  }
}

export async function loadDomains() {
  const outDir = await external('headless')
  const graph = []
  await build({
    ...base, plugins: [graphGuard(graph, true)],
    build: {
      ssr: join(root, prefix, 'domains.ts'), outDir, emptyOutDir: false, target: 'node24',
      rollupOptions: { output: { entryFileNames: 'check.mjs', inlineDynamicImports: true } },
    },
  })
  const domains = await import(pathToFileURL(join(outDir, 'check.mjs')).href)
  return { content: domains.content, engine: domains.engine, graph }
}

export async function buildPage() {
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(root, prefix)],
    { cwd: root, stdio: 'inherit' })
  const out = await external('build')
  const outDir = join(out, 'page')
  const graph = []
  const result = await build({
    ...base, plugins: [react(), graphGuard(graph, false)],
    build: { outDir, emptyOutDir: false, rollupOptions: { input } },
  })
  const manifest = result.output.map(asset => asset.fileName)
  assert(manifest.includes(page) && manifest.every(file => file === page || file.startsWith('assets/')))
  await writeFile(join(out, 'graph.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('G18 独立构建及依赖图：' + out)
  return { outDir, graph, manifest }
}

const reject = res => { res.writeHead(404); res.end('Not found') }
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
}

export async function preview({ outDir, manifest }, port = 0) {
  const routes = new Map()
  for (const file of manifest) {
    const type = types[extname(file)]
    assert(type, '未知资源：' + file)
    routes.set('/' + file, { type, bytes: await readFile(join(outDir, file)) })
  }
  routes.set('/' + prefix, routes.get('/' + page))
  const server = createServer((req, res) => {
    const asset = routes.get(req.url.split('?')[0])
    if (!asset || req.headers.host !== host + ':' + server.address().port ||
        !['GET', 'HEAD'].includes(req.method)) return reject(res)
    res.writeHead(200, {
      'Content-Type': asset.type, 'Content-Length': asset.bytes.length, 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
    })
    res.end(req.method === 'GET' ? asset.bytes : undefined)
  })
  server.listen({ host, port, exclusive: true })
  await once(server, 'listening')
  return {
    url: 'http://' + host + ':' + server.address().port + '/' + prefix,
    async close() {
      const done = once(server, 'close')
      server.close()
      server.closeAllConnections()
      await done
    },
  }
}

export async function dev(port) {
  const cacheDir = join(await external('dev'), 'node_modules', '.vite')
  const vendor = [cacheDir, join(root, 'node_modules')].map(dir => '/@fs/' + normalizePath(dir).replace(/^\//, '') + '/')
  const fence = {
    name: 'g18-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        let path
        try { path = decodeURIComponent(req.url.split('?')[0]) } catch { return reject(res) }
        if (path.includes('..') || path.includes('%') || path.includes('\\')) return reject(res)
        if (allowed(path.slice(1), false) || vendor.some(dir => path.startsWith(dir)) ||
            ['/@vite/client', '/@vite/env', '/@react-refresh'].includes(path)) return next()
        reject(res)
      })
    },
  }
  const server = await createVite({
    ...base, cacheDir, plugins: [fence, react()],
    server: { host, port, strictPort: true, cors: false, open: false, fs: { strict: true, allow: [root, cacheDir] } },
  })
  try {
    await server.listen()
    return { url: 'http://' + host + ':' + port + '/' + prefix, close: () => server.close() }
  } catch (error) {
    await server.close()
    throw error
  }
}

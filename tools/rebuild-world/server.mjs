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
const prefix = 'tools/rebuild-world/'
const html = prefix + 'index.html'
export const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const input = join(root, html)
const base = {
  root, appType: 'mpa', configFile: false, envFile: false, publicDir: false, base: '/',
  logLevel: 'warn', optimizeDeps: { entries: [input] },
}

export async function external(label) {
  const parent = await realpath(tmpdir())
  const rel = relative(root, parent)
  assert(rel === '..' || rel.startsWith('..' + sep), '请将 TMPDIR 设在仓库外')
  return mkdtemp(join(parent, 'wendao-g16-' + label + '-'))
}

// Bundle only public domain exports into a temporary Node module. No browser,
// dev server, emitted JS in src, custom module loader or root config edits.
export async function loadDomains() {
  const outDir = await external('headless')
  await build({
    ...base, build: {
      outDir, emptyOutDir: false, ssr: join(root, prefix, 'domains.ts'), target: 'node24',
      rollupOptions: { output: { entryFileNames: 'domain.mjs', inlineDynamicImports: true } },
    },
  })
  return import(pathToFileURL(join(outDir, 'domain.mjs')).href)
}

const required = ['src/game/world/', 'src/game/migration/', 'src/rebuild/features/world/',
  'src/game/contracts/', 'src/rebuild/runtime/', 'src/rebuild/storage/']
function allowed(file) {
  // The legacy parser and its pure data/engine dependencies are read-only.
  if (file.includes('..') || file.includes('\\') || /\.test\.|\.csv$|\/store\//.test(file)) return false
  return file.startsWith('node_modules/') || [html, prefix, prefix + 'main.tsx'].includes(file)
    || required.some(dir => file.startsWith(dir))
    || /^src\/(?:data|engine|types|utils|game\/(?:time|assets|cultivation|rebirth))\//.test(file)
}

export async function buildPage() {
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(root, prefix)],
    { cwd: root, stdio: 'inherit' })
  const out = await external('build')
  const outDir = join(out, 'page')
  const graph = []
  const name = id => normalizePath(id).replace(normalizePath(root) + '/', '').replaceAll('\0', '')
  const guard = {
    name: 'g16-graph',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id)
        const file = name(id)
        const virtual = id.startsWith('\0') && !file.startsWith('src/') && !file.startsWith('/')
        assert(!info.isExternal && (virtual || allowed(file.split('?')[0])), '脱离试卷边界：' + file)
        graph.push({ file, imports: [...info.importedIds, ...info.dynamicallyImportedIds].map(name).sort() })
      }
      graph.sort((a, b) => a.file.localeCompare(b.file))
      for (const dir of required) assert(graph.some(row => row.file.startsWith(dir)), '缺接线：' + dir)
    },
  }
  const result = await build({
    ...base, plugins: [react(), guard],
    build: { outDir, emptyOutDir: false, rollupOptions: { input } },
  })
  const manifest = result.output.map(file => file.fileName)
  assert(manifest.includes(html) && manifest.every(file => file === html || file.startsWith('assets/')))
  await writeFile(join(out, 'graph.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('G16 构建及依赖图：' + out)
  return { graph, outDir, manifest }
}

const reject = res => { res.writeHead(404); res.end('Not found') }
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
}

export async function preview({ manifest, outDir }, port = 0) {
  const routes = new Map()
  for (const file of manifest) {
    const type = mime[extname(file)]
    assert(type, '未知资源：' + file)
    routes.set('/' + file, { type, bytes: await readFile(join(outDir, file)) })
  }
  routes.set('/' + prefix, routes.get('/' + html))
  const server = createServer((req, res) => {
    const asset = routes.get(req.url.split('?')[0])
    if (!asset || req.headers.host !== host + ':' + server.address().port ||
        !['GET', 'HEAD'].includes(req.method)) return reject(res)
    res.writeHead(200, {
      'Content-Type': asset.type, 'Cache-Control': 'no-store', 'Content-Length': asset.bytes.length,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
    })
    res.end(req.method === 'GET' ? asset.bytes : undefined)
  })
  server.listen({ port, host, exclusive: true })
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
    name: 'g16-dev',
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
    ...base, cacheDir, plugins: [fence, react()],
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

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
const folder = 'tools/rebuild-cave/'
const home = '/' + folder
const html = folder + 'index.html'
const input = join(repo, html)
const own = ['src/game/cave/', 'src/game/economy/', 'src/rebuild/features/cave/']
const expected = [...own, 'src/game/contracts/', 'src/game/assets/', 'src/game/time/',
  'src/rebuild/runtime/', 'src/rebuild/storage/']
const allowed = [...expected, 'src/game/production/']
const art = ['cave', 'alchemy', 'market'].map(name => 'public/art/scene-' + name + '.jpg')
const inScope = file => file === html || file === folder + 'entry.ts' || art.includes(file) ||
  (allowed.some(dir => file.startsWith(dir)) && /\.(?:tsx?|css)$/.test(file)
    && !/(?:\.test|\/fixtures|\/expected|\/vectors|\/sample)\.tsx?$/.test(file))

export async function temporary(label) {
  const parent = await realpath(tmpdir())
  const path = relative(repo, parent)
  assert(isAbsolute(path) || path === '..' || path.startsWith('..' + sep), '请将 TMPDIR 设到仓库外')
  return mkdtemp(join(parent, 'wendao-g13-' + label + '-'))
}

const options = {
  root: repo, configFile: false, envFile: false, publicDir: false, appType: 'mpa',
  logLevel: 'warn', optimizeDeps: { entries: [input] }, define: { __G13_PRIVATE_ORIGIN__: 'true' },
}

const name = id => normalizePath(id).replaceAll(normalizePath(repo) + '/', '').replaceAll('\0', '')

// Audit actual resolved modules in BOTH directions, including modules absent
// from the minified bundle after tree-shaking. Never write a second classic dist.
function isolate(graph, classic) {
  return {
    name: 'g13-boundary',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const file = name(id)
        const path = file.split('?')[0]
        if (classic) {
          assert(![...own, folder].some(dir => path.startsWith(dir)), '经典入口意外引入 G13：' + file)
          graph.classicModules++
          continue
        }
        const info = this.getModuleInfo(id)
        const virtual = id.startsWith('\0') && !isAbsolute(path) && !path.startsWith('src/')
        assert(!info.isExternal && (inScope(path) || path.startsWith('node_modules/') || virtual),
          '独立试玩越界依赖：' + file)
        graph.modules.push({ file, imports: [...info.importedIds, ...info.dynamicallyImportedIds].map(name).sort() })
      }
    },
  }
}

export async function buildPage() {
  execFileSync(process.execPath, [join(repo, 'node_modules/typescript/bin/tsc'), '-p', join(repo, folder)],
    { cwd: repo, stdio: 'inherit' })
  const out = await temporary('build')
  const outDir = join(out, 'site')
  const graph = { classicModules: 0, modules: [] }
  const bundle = await build({
    ...options, plugins: [react(), isolate(graph, false)],
    build: { outDir, emptyOutDir: false, rollupOptions: { input } },
  })
  graph.modules.sort((a, b) => a.file.localeCompare(b.file))
  for (const dir of expected) {
    assert(graph.modules.some(item => item.file.startsWith(dir)), '缺少实际依赖：' + dir)
  }
  const files = bundle.output.map(asset => asset.fileName)
  assert(files.includes(html) && files.every(file => file === html || file.startsWith('assets/')))
  // Vite may consume CSS url() assets without including them in getModuleIds.
  // Prove the only scene images served are the three original, unmodified JPEGs.
  const images = files.filter(file => file.endsWith('.jpg'))
  const bytes = await Promise.all(images.map(file => readFile(join(outDir, file))))
  assert.equal(images.length, art.length)
  for (const path of art) {
    const original = await readFile(join(repo, path))
    assert(bytes.some(item => item.equals(original)), '缺少原场景：' + path)
  }
  graph.scenes = art
  await build({
    root: repo, envFile: false, configLoader: 'runner', logLevel: 'error',
    plugins: [isolate(graph, true)], build: { write: false, emptyOutDir: false },
  })
  assert(graph.classicModules > 0, '未取得经典版模块图')
  await writeFile(join(out, 'graph.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('G13 独立构建及依赖图：' + out + '（试玩 ' + graph.modules.length
    + ' / 经典版 ' + graph.classicModules + ' 模块，双向越界 0）')
  return { outDir, files, graph }
}

function reject(res) {
  res.writeHead(404)
  res.end('Not found')
}

// Serve only bytes emitted by the build; no default page or source fallback.
export async function preview({ outDir, files }, port = 0) {
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.html': 'text/html; charset=utf-8' }
  const routes = new Map()
  for (const file of files) {
    const mime = types[extname(file)]
    assert(mime, '未知资源：' + file)
    routes.set('/' + file, { mime, bytes: await readFile(join(outDir, file)) })
  }
  routes.set(home, routes.get('/' + html))
  const server = createServer((req, res) => {
    const asset = routes.get(req.url.split('?')[0])
    if (!asset || req.headers.host !== host + ':' + server.address().port
        || !['GET', 'HEAD'].includes(req.method)) return reject(res)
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
    name: 'g13-dev',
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

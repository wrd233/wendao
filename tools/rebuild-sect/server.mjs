import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import { createServer as http } from 'node:http'
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import react from '@vitejs/plugin-react'
import { build, createServer, normalizePath } from 'vite'

const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const host = '127.0.0.1'
const folder = 'tools/rebuild-sect/'
const route = '/' + folder
const index = folder + 'index.html'
const input = join(root, index)

export async function temporary(purpose) {
  const dir = await realpath(tmpdir())
  const name = relative(root, dir)
  assert(isAbsolute(name) || name === '..' || name.startsWith('..' + sep), 'TMPDIR 必须在仓库外')
  return mkdtemp(join(dir, 'wendao-g14-' + purpose + '-'))
}

function permitted(file) {
  return file === index || file === folder + 'entry.ts' || file === 'src/data/sect.ts' ||
    /^src\/(game\/(dao|sect|assets|contracts|time|cultivation)|rebuild\/(runtime|storage|features\/sect))\/[\w/-]+\.(tsx?|css)$/.test(file)
}

const config = {
  root, appType: 'mpa', base: '/', configFile: false, envFile: false, publicDir: false,
  logLevel: 'warn', define: { __G14_PRIVATE_ORIGIN__: 'true' }, optimizeDeps: { entries: [input] },
}

function display(id) {
  return normalizePath(id).replaceAll(normalizePath(root) + '/', '').replaceAll('\0', '')
}

export async function buildPage() {
  const out = await temporary('build')
  execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(root, folder)], {
    cwd: root, stdio: 'inherit',
  })
  const graph = []
  const guard = {
    name: 'g14-only',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const mod = this.getModuleInfo(id)
        const file = display(id).split('?')[0]
        const virtual = id.startsWith('\0') && !file.includes('src/') && !isAbsolute(file)
        assert(!mod.isExternal && (permitted(file) || file.startsWith('node_modules/') || virtual), '越界依赖：' + file)
        graph.push({ file, imports: [...mod.importedIds, ...mod.dynamicallyImportedIds].map(display).sort() })
      }
      for (const path of ['src/game/dao/', 'src/game/sect/', 'src/game/assets/', 'src/game/contracts/',
        'src/rebuild/runtime/', 'src/rebuild/storage/', 'src/rebuild/features/sect/']) {
        assert(graph.some(x => x.file.startsWith(path)), '缺少领域依赖：' + path)
      }
    },
  }
  const dir = join(out, 'site')
  const bundle = await build({ ...config, plugins: [react(), guard],
    build: { outDir: dir, emptyOutDir: false, rollupOptions: { input } } })
  const files = bundle.output.map(item => item.fileName)
  assert(files.includes(index) && files.every(f => f === index || f.startsWith('assets/')))
  await writeFile(join(out, 'graph.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('G14 独立构建及依赖图：' + out)
  return { dir, files, graph }
}

function reject(res) { res.writeHead(404); res.end('Not found') }

export async function preview(site, port = 0) {
  const files = new Map()
  for (const name of site.files) {
    const type = name.endsWith('.css') ? 'text/css' : name.endsWith('.js') ? 'text/javascript' : 'text/html'
    files.set('/' + name, { data: await readFile(join(site.dir, name)), type })
  }
  files.set(route, files.get('/' + index))
  const server = http((req, res) => {
    const file = files.get(req.url.split('?')[0])
    if (!file || req.headers.host !== host + ':' + server.address().port ||
      !['HEAD', 'GET'].includes(req.method)) return reject(res)
    res.writeHead(200, {
      'Cache-Control': 'no-store', 'Content-Type': file.type + '; charset=utf-8', 'Content-Length': file.data.length,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    })
    res.end(req.method === 'GET' ? file.data : undefined)
  })
  server.listen({ host, port, exclusive: true })
  await once(server, 'listening')
  return { url: 'http://' + host + ':' + server.address().port + route, async close() {
    const ended = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await ended
  } }
}

export async function dev(port) {
  const cacheDir = join(await temporary('dev'), 'node_modules', '.vite')
  const filter = {
    name: 'g14-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.headers.host !== host + ':' + port) return reject(res)
        let path
        try { path = decodeURIComponent(req.url.split('?')[0]) } catch { return reject(res) }
        if (path.includes('..') || path.includes('\\') || path.includes('%')) return reject(res)
        if (path === route || permitted(path.slice(1)) || path.startsWith('/node_modules/') ||
          path.startsWith('/@fs/' + normalizePath(cacheDir).replace(/^\//, '') + '/') ||
          ['/@vite/client', '/@react-refresh', '/@vite/env'].includes(path)) return next()
        reject(res)
      })
    },
  }
  const vite = await createServer({ ...config, cacheDir, plugins: [filter, react()],
    server: { host, port, strictPort: true, cors: false, open: false, fs: { strict: true, allow: [root, cacheDir] } } })
  try {
    await vite.listen()
    return { url: 'http://' + host + ':' + port + route, close: () => vite.close() }
  } catch (e) { await vite.close(); throw e }
}

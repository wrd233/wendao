import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import react from '@vitejs/plugin-react'
import { build, createServer as vite, normalizePath } from 'vite'

const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const host = '127.0.0.1'
const home = '/tools/rebuild-heaven/'
const html = home.slice(1) + 'index.html'
const input = join(root, html)
const options = {
  root, configFile: false, envFile: false, publicDir: false, appType: 'mpa',
  logLevel: 'warn', optimizeDeps: { entries: [input] },
}

export async function temporary(label) {
  const parent = await realpath(tmpdir())
  const scope = relative(root, parent)
  assert(isAbsolute(scope) || scope === '..' || scope.startsWith('..' + sep), '请把临时目录设到仓库外')
  return mkdtemp(join(parent, 'wendao-g15-' + label + '-'))
}

function allowed(path) {
  return path === html || /^public\/art\/summit\/(storm|heaven|void)\.webp$/.test(path)
    || (/^src\/(game\/(heaven|assets|contracts|time|cultivation|rebirth|tower|treasures)|rebuild\/(runtime|storage|features\/heaven))\/.+\.(tsx?|css)$/.test(path)
      && !/(?:\.test|\/fixtures|\/vectors|\/sample)\.tsx?$/.test(path))
}

export async function buildPage() {
  const out = await temporary('build')
  const outDir = join(out, 'site')
  // Check all resolved production modules, not just surviving, minified code.
  const graph = { modules: [] }
  const boundary = {
    name: 'g15-domain-boundary',
    generateBundle() {
      for (const id of this.getModuleIds()) {
        const file = normalizePath(id).replaceAll(normalizePath(root) + '/', '').replaceAll('\0', '')
        const path = file.split('?')[0]
        const virtual = id.startsWith('\0') && !isAbsolute(path) && !path.startsWith('src/')
        assert(!this.getModuleInfo(id).isExternal && (virtual || allowed(path) || path.startsWith('node_modules/')),
          '试玩入口引入未许可模块：' + file)
        graph.modules.push(file)
      }
    },
  }
  const result = await build({
    ...options, plugins: [react(), boundary],
    build: { outDir, emptyOutDir: false, rollupOptions: { input } },
  })
  graph.modules.sort()
  for (const source of ['game/heaven', 'game/assets', 'game/contracts', 'rebuild/runtime', 'rebuild/storage', 'rebuild/features/heaven']) {
    assert(graph.modules.some(name => name.startsWith('src/' + source + '/')), '缺少实际依赖：' + source)
  }
  const files = result.output.map(entry => entry.fileName)
  assert(files.includes(html) && files.every(file => file === html || file.startsWith('assets/')))
  await writeFile(join(out, 'modules.json'), JSON.stringify(graph, null, 2) + '\n', { flag: 'wx' })
  console.log('G15 独立构建：' + out + '，共 ' + graph.modules.length + ' 个模块，无经典入口。')
  return { outDir, files, graph }
}

function reject(res) {
  res.writeHead(404)
  res.end('Not found')
}

// Only serve emitted bytes. No source tree, profile, SPA fallback or default game.
export async function preview({ outDir, files }, port = 0) {
  const routes = new Map()
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.html': 'text/html; charset=utf-8' }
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

async function dev(port) {
  const cacheDir = join(await temporary('dev'), 'vite')
  const fs = dir => '/@fs/' + normalizePath(dir).replace(/^\//, '') + '/'
  const vendor = ['/node_modules/', fs(cacheDir), fs(join(root, 'node_modules'))]
  const guard = {
    name: 'g15-allowlist',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.headers.host !== host + ':' + port) return reject(res)
        let path
        try { path = decodeURIComponent(req.url.split('?')[0]) } catch { return reject(res) }
        if (path.includes('..') || path.includes('%') || path.includes('\\')) return reject(res)
        if (path === home || allowed(path.slice(1)) || vendor.some(prefix => path.startsWith(prefix))
            || ['/@vite/client', '/@react-refresh', '/@vite/env'].includes(path)) return next()
        reject(res)
      })
    },
  }
  const server = await vite({
    ...options, cacheDir, plugins: [guard, react()],
    server: { host, port, strictPort: true, open: false, cors: false, fs: { strict: true, allow: [root, cacheDir] } },
  })
  try {
    await server.listen()
    return { url: 'http://' + host + ':' + port + home, close: () => server.close() }
  } catch (error) {
    await server.close()
    throw error
  }
}

if (process.argv[1] && await realpath(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { port: { type: 'string' } } })
  const [task] = positionals
  assert(positionals.length === 1 && ['dev', 'preview', 'build'].includes(task)
    && (task !== 'build' || values.port === undefined), '用法：node tools/rebuild-heaven/run.mjs build | dev [--port 48151] | preview [--port 48152]')
  if (task === 'build') {
    await buildPage()
  } else {
    const port = Number(values.port ?? (task === 'dev' ? 48151 : 48152))
    assert(Number.isInteger(port) && port >= 1024 && port <= 65535
      && ![4173, 5173, 47061, 47062, 48089, 48090, 48111, 48112, 48121, 48122, 48131, 48132].includes(port),
    '须使用独占回环端口，不得与其他试玩页或默认游戏共用')
    const service = task === 'dev' ? await dev(port) : await preview(await buildPage(), port)
    process.once('SIGINT', service.close)
    process.once('SIGTERM', service.close)
    console.log('问鼎长生 · ' + task + '：' + service.url + '（仅本机，Ctrl+C 停止）')
  }
}

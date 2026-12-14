import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))
const host = '127.0.0.1'

// Not the game's dev server: no public directory, project config, source files or HMR.
// Keep the tiny consumer bundle in memory and expose only the emitted names.
async function bundle() {
  const cacheDir = await mkdtemp(join(tmpdir(), 'g05-demo-'))
  try {
    const result = await build({
      root, cacheDir, publicDir: false, configFile: false, envFile: false, logLevel: 'error',
      build: { write: false, target: 'es2022', outDir: join(cacheDir, 'dist') },
    })
    const files = new Map()
    for (const { output } of [result].flat()) {
      for (const asset of output) {
        const type = asset.type === 'chunk' ? 'text/javascript' : asset.fileName.endsWith('.css')
          ? 'text/css' : 'text/html'
        files.set('/' + asset.fileName, { type, body: asset.type === 'chunk' ? asset.code : asset.source })
      }
    }
    if (!files.has('/index.html')) throw new Error('G05 consumer entry missing')
    return files
  } finally {
    await rm(cacheDir, { recursive: true, force: true })
  }
}

export async function startDemo({ port = 0 } = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid G05 port')
  const files = await bundle()
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0]
    const asset = files.get(path === '/' ? '/index.html' : path)
    if (req.headers.host !== host + ':' + server.address().port ||
        !['GET', 'HEAD'].includes(req.method) || !asset) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, {
      'Content-Type': asset.type + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'",
    })
    res.end(req.method === 'GET' ? asset.body : undefined)
  })
  server.listen({ host, port, exclusive: true })
  await once(server, 'listening')
  const url = 'http://' + host + ':' + server.address().port + '/'
  const close = () => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
    server.closeAllConnections()
  })
  return { url, close }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const demo = await startDemo({ port: Number(process.env.G05_PORT ?? 0) })
  console.log('G05 · 仅限独立临时浏览器资料目录中的合成档。请在同一临时上下文打开两个页签：')
  console.log(demo.url)
  console.log('Ctrl+C 停止。重启服务如需原测试源，请指定 G05_PORT=' + new URL(demo.url).port)
  const stop = () => {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
    void demo.close()
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

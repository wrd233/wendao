// Node 24 entry point for the actual domain exports. Vite only resolves TS
// module specifiers; no dev server, browser, persisted state or project config.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import { repo, temporary } from './server.mjs'

export async function loadDomains() {
  const outDir = await temporary('headless')
  const entries = ['cultivation', 'rebirth', 'combat', 'assets']
  const input = Object.fromEntries(entries.map(n => [n, join(repo, 'src/game', n, 'index.ts')]))
  const bundle = await build({
    root: repo, configFile: false, envFile: false, publicDir: false, logLevel: 'error',
    build: {
      ssr: true, target: 'node24', outDir, emptyOutDir: false,
      rollupOptions: { input, output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' } },
    },
  })
  for (const chunk of bundle.output) {
    assert(chunk.type === 'chunk')
    for (const id of Object.keys(chunk.modules)) {
      assert(!/\.(?:csv|test\.ts)$|\/src\/(?:engine|rebuild|store)\//.test(id), '无头越界：' + id)
    }
  }
  return Promise.all(entries.map(n => import(pathToFileURL(join(outDir, n + '.mjs')).href)))
}

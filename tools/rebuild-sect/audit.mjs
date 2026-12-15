// Run from any cwd. Only bundle the public game interfaces; no browser, app
// config, golden files, private implementation imports or active game save.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'
import { auditDao } from './audit-dao.mjs'
import { auditSect } from './audit-sect.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const outDir = await mkdtemp(join(tmpdir(), 'wendao-g14-audit-'))
try {
  const names = ['dao', 'sect', 'assets', 'contracts']
  const input = Object.fromEntries(names.map(id => [id, join(root, 'src/game', id, 'index.ts')]))
  const result = await build({
    root, configFile: false, envFile: false, publicDir: false, logLevel: 'error',
    build: {
      target: 'node24', ssr: true, outDir, emptyOutDir: false,
      rollupOptions: { input, output: { entryFileNames: '[name].mjs' } },
    },
  })
  for (const output of result.output) {
    assert.equal(output.type, 'chunk')
    for (const id of Object.keys(output.modules)) {
      assert.doesNotMatch(id, /\.(csv|test\.ts)$|\/src\/(engine|store|rebuild)\//, '越过纯领域边界：' + id)
    }
  }
  const [dao, sect, assets, contracts] = await Promise.all(names.map(id =>
    import(pathToFileURL(join(outDir, id + '.mjs')).href)))
  const report = { dao: auditDao(dao), sect: auditSect(sect, assets, contracts) }
  console.log(JSON.stringify(report, null, 2))
} finally {
  await rm(outDir, { recursive: true })
}

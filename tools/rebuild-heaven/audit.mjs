// Node 24. 编译与证据只落在仓库外。审计不启动页面，也不写入任何游戏世界。
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, normalizePath } from 'vite'
import { thunderAudit } from './audit-thunder.mjs'
import { upperAudit } from './audit-upper.mjs'

const args = process.argv.slice(2)
assert(args.length === 0 || (args.length === 1 && args[0] === '--negative'), '用法：node tools/rebuild-heaven/audit.mjs [--negative]')
const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)))
const parent = await realpath(tmpdir())
const rel = relative(root, parent)
assert(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep), '请将 TMPDIR 设到仓库外')

// 从正式入口取函数，不从测试、预期、演示页或旧引擎取实现。
async function domains() {
  const outDir = await mkdtemp(join(parent, 'g15-audit-build-'))
  const entries = ['heaven', 'assets', 'contracts']
  try {
    const input = Object.fromEntries(entries.map(name => [name, join(root, 'src/game', name, 'index.ts')]))
    const { output } = await build({
      root, configFile: false, envFile: false, publicDir: false, logLevel: 'error',
      build: {
        ssr: true, target: 'node24', outDir, emptyOutDir: false,
        rollupOptions: { input, output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' } },
      },
    })
    for (const chunk of output) {
      assert.equal(chunk.type, 'chunk')
      for (const id of Object.keys(chunk.modules)) {
        const path = normalizePath(relative(root, id))
        assert(/^src\/game\/.+\.ts$/.test(path) &&
          !/(?:\.test|\/fixtures|\/vectors|\/expected)\.ts$/.test(path), '领域审计依赖越界：' + path)
      }
      for (const dependency of [...chunk.imports, ...chunk.dynamicImports]) {
        assert(output.some(other => other.fileName === dependency), '领域审计含外部依赖：' + dependency)
      }
    }
    return await Promise.all(entries.map(name => import(pathToFileURL(join(outDir, name + '.mjs')).href)))
  } finally {
    await rm(outDir, { recursive: true, force: true })
  }
}

// 固定表只在产生全部实测行后读取。当前四个单值表没有引号、转义逗号或多行单元格。
async function compare(file, header, actual) {
  const bytes = await readFile(join(root, 'docs/specs/current-design/model/results', file))
  const lines = bytes.toString('utf8').replace(/^\uFEFF/, '').replace(/\r?\n$/, '').split(/\r?\n/)
  assert.equal(lines.shift(), header, file + ':表头')
  assert.equal(lines.length, actual.length, file + ':行数')
  const columns = header.split(',')
  lines.forEach((line, i) => {
    const path = file + ':' + (i + 2)
    assert(!line.includes('"'), path + ':不支持的 CSV 转义格式')
    const expected = line.split(',')
    assert.equal(expected.length, columns.length, path + ':预期列数')
    assert.equal(actual[i].length, columns.length, path + ':实测列数')
    if (args[0] === '--negative' && path === 'thunder.csv:7') {
      // 故意破坏内存中的一格黄金预期：退出非零，原表不变。
      expected[columns.indexOf('可过')] = '9'
    }
    expected.forEach((value, j) => assert.equal(String(actual[i][j]), value, path + ':' + columns[j]))
  })
  return { file, sha256: createHash('sha256').update(bytes).digest('hex'),
    rows: actual.length, fields: actual.length * columns.length, differences: 0 }
}

const [heaven, assets, contracts] = await domains()
const report = {
  thunder: await thunderAudit(heaven, compare),
  upper: await upperAudit(heaven, assets, contracts, compare),
}
const file = join(await mkdtemp(join(parent, 'g15-audit-')), 'audit.json')
await writeFile(file, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ file, ...report }))

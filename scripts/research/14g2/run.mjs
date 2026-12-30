// Node 24, run from repo root. No browser, user storage, generated source or extra npm dependency.
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import ts from 'typescript'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { relative, resolve, dirname } from 'node:path'

const base = '14891402409462bacffde61cc5507634e59dd128'
const [version, task, destination] = process.argv.slice(2)
if (!['v13', 'current'].includes(version) || !/^[a-z]+$/.test(task) || !destination)
  throw Error('node scripts/research/14g2/run.mjs v13|current task ../evidence')
const dir = resolve(destination)
if (!relative('.', dir).startsWith('../')) throw Error('Choose a directory outside the worktree')
mkdirSync(dir, { recursive: true })
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
const changes = new Set(git('diff', '--name-only', base, '--', 'src').trim().split('\n'))
const files = {
  'v13-driver': ['scripts/research/v13IdlePacingSim.ts', 'Run, kit, main, plan, get, reset, epoch, testPressure'],
  'v13-profile': ['src/engine/balanceAudit.test.ts', 'profile, raidParty, pilot, clearedGate'],
}

// Reuse the exact fixture/build functions by name. Drop only top-level invocations,
// including suite registration. No line-number extraction or edits to the originals.
function declarations(path, names) {
  const source = git('show', base + ':' + path)
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  return (
    file.statements
      .filter(
        (node) =>
          (ts.isImportDeclaration(node) &&
            !['vitest', '../test/combatHarness', '../test/lifeSimulation'].includes(node.moduleSpecifier.text)) ||
          ts.isVariableStatement(node) ||
          ts.isFunctionDeclaration(node) ||
          ts.isClassDeclaration(node) ||
          ts.isTypeAliasDeclaration(node) ||
          ts.isInterfaceDeclaration(node),
      )
      .map((node) => node.getText(file))
      .join('\n') +
    '\nexport { ' +
    names +
    ' }'
  )
}

const result = await build({
  entryPoints: ['scripts/research/14g2/' + task + '.ts'],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  define: { LAB_DIR: JSON.stringify(dir), LAB_VERSION: JSON.stringify(version) },
  plugins: [
    {
      name: 'frozen-fixtures',
      setup(api) {
        api.onResolve({ filter: /^v13-(driver|profile)$/ }, ({ path }) => ({ path, namespace: 'fixtures' }))
        api.onLoad({ filter: /.*/, namespace: 'fixtures' }, ({ path }) => {
          const [source, names] = files[path]
          return { contents: declarations(source, names), loader: 'ts', resolveDir: dirname(resolve(source)) }
        })
        // Isolate truly cold vs warm calls. Only the timing probe can clear or count cache entries.
        if (['benchmark', 'control', 'tactics'].includes(task))
          api.onLoad({ filter: /\/engine\/domainBudget\.ts$/ }, ({ path }) => {
            const source =
              version === 'v13' ? git('show', base + ':' + relative('.', path)) : readFileSync(path, 'utf8')
            if (task === 'tactics') {
              const line = 'const attack = targetDps * pacing / unit'
              if (!source.includes(line)) throw Error('refresh the response probe')
              return {
                loader: 'ts',
                contents: source.replace(
                  line,
                  line +
                    '\n  globalThis.comparison = { sample, unit, king: response.dps, pacing, relative: sample === 50 ? 1 : unit / response.dps / pacing }',
                ),
              }
            }
            const mark = 'const prior = responses.get(key)'
            if (!source.includes(mark)) throw Error('refresh the timing probe')
            return {
              loader: 'ts',
              contents:
                source.replace(mark, mark + '\n  globalThis.lab.calls++; if (!prior) globalThis.lab.cold++') +
                '\nglobalThis.lab = { calls: 0, cold: 0, clear: () => responses.clear() }',
            }
          })
        // Read modified production modules from git when running the control arm.
        if (version === 'v13')
          api.onLoad({ filter: /\/src\/.*\.tsx?$/ }, ({ path }) => {
            const name = relative('.', path)
            if (changes.has(name))
              return { contents: git('show', base + ':' + name), loader: name.endsWith('x') ? 'tsx' : 'ts' }
          })
      },
    },
  ],
})
const require = createRequire(import.meta.url)
new Function('require', result.outputFiles[0].text)(require)

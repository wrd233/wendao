// Node 24, run from repo root. No browser, user storage, generated source or extra npm dependency.
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import ts from 'typescript'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { relative, resolve, dirname } from 'node:path'

const base = '14891402409462bacffde61cc5507634e59dd128'
const [version, task, destination] = process.argv.slice(2)
if (!['v13', 'g2', 'current'].includes(version) || !/^[a-z]+$/.test(task) || !destination)
  throw Error('node scripts/research/14g2/run.mjs v13|g2|current task ../evidence')
const dir = resolve(destination)
if (!relative('.', dir).startsWith('../') && dir !== resolve('scripts/research/v15-combat/results')
  && dir !== resolve('node_modules/.v15/lab')) throw Error('Choose the V15 output directory or an isolated lab')
mkdirSync(dir, { recursive: true })
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
const engine = version === 'g2' ? 'e4fa9231f34c735127bdc5124f830c2366bfe850' : base
const changes = new Set(git('diff', '--name-only', engine, '--', 'src').trim().split('\n'))
const files = {
  'v13-driver': ['scripts/research/v13IdlePacingSim.ts', 'Run, kit, main, plan, get, reset, epoch, testPressure'],
  'v13-profile': ['src/engine/balanceAudit.test.ts', 'profile, raidParty, pilot, clearedGate'],
}

// Reuse the exact fixture/build functions by name. Drop only top-level invocations,
// including suite registration. No line-number extraction or edits to the originals.
function declarations(path, names) {
  let source = git('show', base + ':' + path)
  if (task === 'divergence' && path.endsWith('v13IdlePacingSim.ts')) {
    const start = source.indexOf('function testPressure(')
    const end = source.indexOf('type Cell', start)
    const original = source.slice(start, end)
    const step = 'const r = inkResult(stepArena(a, 120 * ARENA_HZ))'
    if (!original.includes(step)) throw Error('Pressure driver changed')
    const traced = original.replace(step, 'const r = globalThis.tracePressure(a, stage, get())')
      .replace('if (start === 15) {', 'if (start === 15) { globalThis.preRest(get())')
    source = source.slice(0, start) + traced + source.slice(end)
  }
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
  entryPoints: ['scripts/research/' + (task === 'divergence' ? 'v15-combat/' : '14g2/') + task + '.ts'],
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
              version !== 'current' ? git('show', engine + ':' + relative('.', path)) : readFileSync(path, 'utf8')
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
        if (version !== 'current')
          api.onLoad({ filter: /\/src\/.*\.tsx?$/ }, ({ path }) => {
            const name = relative('.', path)
            if (changes.has(name))
              return { contents: git('show', engine + ':' + name), loader: name.endsWith('x') ? 'tsx' : 'ts' }
          })
      },
    },
  ],
})
const require = createRequire(import.meta.url)
new Function('require', result.outputFiles[0].text)(require)

import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import ts from 'typescript'

const repo = fileURLToPath(new URL('../../../', import.meta.url))
const { values } = parseArgs({ options: { root: { type: 'string' }, out: { type: 'string' }, check: { type: 'string', default: 'all' } } })
assert(['all', 'domains'].includes(values.check), 'use --check all or --check domains')
const root = resolve(values.root ?? repo)
const appConfig = resolve(root, 'tsconfig.app.json')
const config = ts.readConfigFile(appConfig, ts.sys.readFile)
assert(!config.error, 'could not read tsconfig.app.json')
const { options, errors } = ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(appConfig))
assert.equal(errors.length, 0, 'could not resolve tsconfig.app.json')

const local = absolute => relative(root, absolute).split(sep).join('/')
const source = name => /\.[cm]?[jt]sx?$/.test(name) && !/\.d\.[cm]?ts$/.test(name)
const scope = name => /^src\/(game|rebuild)\//.test(name)
const tests = name => /\.(test|spec)\.[cm]?[jt]sx?$/.test(name)
const serial = value => JSON.stringify(value, null, 2) + '\n'
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0
const cache = ts.createModuleResolutionCache(root, name => name, options)
const all = readdirSync(resolve(root, 'src'), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && source(entry.name))
  .map(entry => local(resolve(entry.parentPath, entry.name))).sort(cmp)
const nodes = new Set(all)
const unresolved = []
const computed = []
const resources = []
const refs = new Map()

for (const from of all) {
  const absolute = resolve(root, from)
  const code = ts.createSourceFile(absolute, readFileSync(absolute, 'utf8'), ts.ScriptTarget.Latest, true)
  const rows = []
  function add(node, expression, kind, isType) {
    const line = code.getLineAndCharacterOfPosition(node.getStart(code)).line + 1
    if (!expression || !ts.isStringLiteralLike(expression)) {
      computed.push({ from, line, kind })
      return
    }
    const specifier = expression.text
    const result = ts.resolveModuleName(specifier, absolute, options, ts.sys, cache).resolvedModule
    const to = result && local(result.resolvedFileName)
    if (to && nodes.has(to)) rows.push({ from, to, line, specifier, kind, typeOnly: !!isType })
    else if (specifier.startsWith('.') && !result) {
      const asset = resolve(dirname(absolute), specifier.split('?')[0])
      if (existsSync(asset) && /\.(csv|css|svg|png|jpe?g|webp|woff2?|mp3|wav)$/.test(asset)) {
        resources.push({ from, line, to: local(asset) })
      } else unresolved.push({ from, line, specifier })
    }
  }
  function walk(node) {
    if (ts.isImportDeclaration(node)) {
      const c = node.importClause
      add(node, node.moduleSpecifier, 'import', c?.isTypeOnly)
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      add(node, node.moduleSpecifier, 're-export', node.isTypeOnly)
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node, node.moduleReference.expression, 'import-equals', node.isTypeOnly)
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(node, node.argument.literal, 'import-type', true)
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      add(node, node.arguments[0], 'literal-dynamic', false)
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require') {
      add(node, node.arguments[0], 'require', false)
    }
    ts.forEachChild(node, walk)
  }
  walk(code)
  refs.set(from, rows)
}
const edges = [...refs.values()].flat()

function cycles(selected, include, graphEdges = edges) {
  const graph = new Map(selected.map(n => [n, new Set()]))
  for (const edge of graphEdges) if (include(edge) && graph.has(edge.from) && graph.has(edge.to)) {
    graph.get(edge.from).add(edge.to)
  }
  let index = 0
  const records = new Map()
  const stack = []
  const components = []
  function visit(n) {
    const rec = { index, low: index++, active: true }
    records.set(n, rec)
    stack.push(n)
    for (const m of graph.get(n)) {
      if (!records.has(m)) {
        visit(m)
        rec.low = Math.min(rec.low, records.get(m).low)
      } else if (records.get(m).active) rec.low = Math.min(rec.low, records.get(m).index)
    }
    if (rec.low === rec.index) {
      const component = []
      let m
      do {
        m = stack.pop()
        records.get(m).active = false
        component.push(m)
      } while (m !== n)
      if (component.length > 1 || graph.get(n).has(n)) {
        component.sort(cmp)
        const group = new Set(component)
        components.push({
          modules: component,
          edges: graphEdges.filter(e => include(e) && group.has(e.from) && group.has(e.to)),
        })
      }
    }
  }
  for (const n of graph.keys()) if (!records.has(n)) visit(n)
  return components.sort((a, b) => cmp(a.modules[0], b.modules[0]))
}

const scoped = all.filter(scope)
const internal = edges.filter(e => scope(e.from) && scope(e.to))
const launcherImports = computed.filter(e => e.from === 'src/rebuild/runtime/stress-2000.mjs')
const staticModules = cycles(scoped, () => true)
const runtimeModules = cycles(scoped, e => !e.typeOnly)
const domain = file => file.split('/').slice(0, 3).join('/')
const domainGraph = internal.filter(e => !tests(e.from) && domain(e.from) !== domain(e.to))
  .map(e => ({ from: domain(e.from), to: domain(e.to), typeOnly: e.typeOnly, import: e }))
const domainCycles = cycles([...new Set(scoped.map(domain))].sort(cmp), () => true, domainGraph)
const cycleReport = {
  schema: 1,
  roots: ['src/game/', 'src/rebuild/'],
  method: 'TypeScript AST and bundler resolution; Tarjan strongly connected components, including self-imports. Tests, type-only imports, re-exports and literal dynamic imports are included.',
  moduleCount: scoped.length,
  edgeCount: internal.length,
  typeOnlyEdgeCount: internal.filter(e => e.typeOnly).length,
  staticCycleCount: staticModules.length,
  runtimeCycleCount: runtimeModules.length,
  productionCrossDomainCycleCount: domainCycles.length,
  staticModules,
  runtimeModules,
  domainCycles,
  unresolvedRelative: unresolved.filter(e => scope(e.from)),
  nonLiteralImports: computed.filter(e => scope(e.from) && !launcherImports.includes(e)),
  computedBenchmarkImports: launcherImports,
  staticResourceImports: resources.filter(e => scope(e.from)),
  towerTreasuresRuntimeEdges: internal.filter(e => !e.typeOnly && !tests(e.from)
    && ((e.from.startsWith('src/game/tower/') && e.to.startsWith('src/game/treasures/'))
      || (e.from.startsWith('src/game/treasures/') && e.to.startsWith('src/game/tower/')))),
}

function purpose({ from, to }) {
  if (from === 'src/game/migration/accounts.ts') return '经典权益尺度及实际奖励复算，只用于迁移差额'
  if (from === 'src/game/migration/reader.ts') return '只读旧档编解码、自然结算和规则元数据'
  if (from === 'src/game/migration/estate.ts') return '旧档实物、配置与权益识别和映射'
  if (from === 'src/game/migration/fixtures.ts') return '经典结构的合成迁移夹具与序列化'
  if (tests(from)) return '以冻结经典数据、规则或编解码器对照测试，不是成熟版入口'
  if (from === 'src/game/content/sectMaps.ts') return '共享宗战地图、对手、秘技及器物数据'
  if (from === 'src/game/sect/halls.ts') return '共享宗门弟子、灵根与灵脉目录'
  if (from === 'src/game/world/battle.ts') return '只读灵脉目录作战事地点定位'
  if (from === 'src/game/world/chronicleWorks.ts') return '共享图鉴定义与组合效果的只读计算'
  if (from === 'src/game/world/rts.ts') return to.includes('/engine/')
    ? '复用既有纯宗战求解器，不连接经典版存档或 UI'
    : '共享宗战地图、结算局面与预设数据'
  throw new Error('Unclassified classic edge: ' + from + ' → ' + to)
}
const boundary = edges.filter(e => scope(e.from) && /^src\/(data|engine)\//.test(e.to))
  .map(e => ({ ...e, owner: e.from.split('/').slice(0, 3).join('/'), purpose: purpose(e), test: tests(e.from) }))
const reverse = []
const reached = new Set()
const pending = ['src/main.tsx']
while (pending.length) {
  const name = pending.pop()
  if (reached.has(name)) continue
  reached.add(name)
  for (const edge of refs.get(name) ?? []) {
    if (scope(edge.to)) reverse.push(edge)
    pending.push(edge.to)
  }
}
const boundaryReport = {
  schema: 1,
  classicEntry: 'src/main.tsx',
  classicEntryReachableModuleCount: reached.size,
  classicEntryReverseEdgeCount: reverse.length,
  classicEntryReverseEdges: reverse,
  edgeCount: boundary.length,
  testEdgeCount: boundary.filter(e => e.test).length,
  edges: boundary,
}
if (values.out) {
  writeFileSync(resolve(values.out, 'cycles.json'), serial(cycleReport))
  writeFileSync(resolve(values.out, 'classic-boundary.json'), serial(boundaryReport))
}
console.log(serial({
  modules: scoped.length, internalEdges: internal.length,
  staticCycles: staticModules.map(c => c.modules), runtimeCycles: runtimeModules.map(c => c.modules),
  domainCycles: domainCycles.map(c => c.modules),
  classicBoundaryEdges: boundary.length, reverseEdges: reverse,
  unresolved: cycleReport.unresolvedRelative, computed: cycleReport.nonLiteralImports,
}).trimEnd())
assert.equal(cycleReport.unresolvedRelative.length, 0, 'unresolved local modules')
assert.equal(cycleReport.nonLiteralImports.length, 0, 'non-literal internal import cannot be certified')
assert.equal(boundaryReport.classicEntryReverseEdgeCount, 0, 'classic depends on rebuild')
assert.equal(cycleReport.productionCrossDomainCycleCount, 0, 'cross-domain cycle(s)')
if (values.check === 'all') assert.equal(cycleReport.staticCycleCount, 0, 'internal cycle(s)')

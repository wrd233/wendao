// Rebuild both revisions with the *same* local dependency graph; no network,
// persistent extra checkout, ref edit or dependency installation.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'
import { fingerprint, hash, pinned } from './build-id.mjs'

const root = resolve(import.meta.dirname, '../../..')
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'})
const changed = () => [...new Set([
  ...git('diff', '--name-only', '--no-renames', '-z', pinned).split('\0'),
  ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0'),
].filter(Boolean))].sort()
const allowed = [
  /^docs\/development\/V8-20B\/.+$/,
  /^src\/engine\/craftDisclosure(?:\.test)?\.ts$/,
  /^src\/components\/panels\/crafts\/[^/]+$/,
  /^src\/components\/panels\/(?:MarketPanel|CavePanel|PocketCosmosSheet|AlchemyPanel)\.tsx$/,
  /^src\/components\/panels\/market\/(?:CommonMarket|NightMarket|Gathering|GatheringPortrait|SeekingMarket|ShardExchange|TargetPicker|WishSeal)\.tsx$/,
  /^src\/components\/panels\/market\/market(?:Hall|Stage)\.css$/,
  /^src\/components\/panels\/(?:cave|alchemy)Craft\.css$/,
  /^src\/styles\/scene-(?:market|cave|alchemy)\.css$/,
]
const bytes = value => ({raw: Buffer.byteLength(value), gzip: gzipSync(value).length})
const sourceDigest = async paths => hash((await Promise.all(paths.map(async p => hash(await readFile(join(root, p))) + '  ' + p + '\n'))).join(''))
const scope = async () => {
  git('merge-base', '--is-ancestor', pinned, 'HEAD')
  const paths = changed()
  const violations = paths.filter(p => !allowed.some(re => re.test(p)))
  assert.deepEqual(violations, [], 'Outside V8-20B: ' + violations.join(', '))
  const source = paths.filter(p => p.startsWith('src/'))
  return {pinned, node: process.version, violations, source, sourceSha256: await sourceDigest(source)}
}

async function auditOne(tree, outDir, source) {
  const graph = new Map()
  const warnings = []
  await build({
    root: tree, configFile: join(tree, 'vite.config.ts'), logLevel: 'warn',
    customLogger: {
      hasWarned: false, info() {}, error(message) { console.error(message) },
      warn(message) { warnings.push(message.replace(/\u001b\[[\d;]*m/g, '')) },
      warnOnce(message) { this.warn(message) }, clearScreen() {}, hasErrorLogged() { return false },
    },
    plugins: [{
      name: 'v8-20b-static-closure',
      writeBundle: {
        order: 'post',
        handler(_, bundle) {
          for (const [name, chunk] of Object.entries(bundle))
            if (chunk.type === 'chunk') graph.set(name, chunk)
        },
      },
    }],
    build: {outDir, emptyOutDir: false, reportCompressedSize: false},
  })
  const html = await readFile(join(outDir, 'index.html'), 'utf8')
  const hints = html.match(/<script\b[^>]*id="scene-hints"[^>]*>([^<]+)<\/script>/)?.[1]
  assert(hints && JSON.parse(hints).cave && JSON.parse(hints).alchemy)
  // Only literal script/link URLs commit to cold transfers. Include writer-gated
  // mount, all its static imports and CSS; don't walk dynamic imports or JSON hints.
  const cold = new Set([...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="\/?(assets\/[^"]+\.(?:js|css))"/g)].map(m => m[1]))
  assert([...cold].some(file => /\/mount-/.test(file)))
  for (const file of cold) {
    const part = graph.get(file)
    if (file.endsWith('.js')) assert(part, file)
    for (const child of part?.imports ?? []) cold.add(child)
    for (const css of part?.viteMetadata?.importedCss ?? []) cold.add(css)
  }
  const list = []
  for (const file of [...cold].sort()) list.push({file, ...bytes(await readFile(join(outDir, file)))})
  const sum = (ext, key) => list.filter(f => f.file.endsWith(ext)).reduce((n, f) => n + f[key], 0)
  const js = {raw: sum('.js', 'raw'), gzip: sum('.js', 'gzip')}
  const css = {raw: sum('.css', 'raw'), gzip: sum('.css', 'gzip')}
  const entry = list.find(f => /^assets\/index-.*\.js$/.test(f.file))
  assert(entry)
  const eager = new Set(), lazy = [], chunks = []
  for (const [file, chunk] of graph) {
    const modules = Object.keys(chunk.modules).map(id => id.slice(id.indexOf('/src/') + 1))
    const relevant = modules.filter(id => source.includes(id.split('?')[0]) &&
      !/^src\/styles\/scene-(?:market|cave|alchemy)\.css\?(?:url|transform-only)$/.test(id))
    if (cold.has(file)) for (const id of relevant) eager.add(id)
    else if (relevant.length) lazy.push({file, modules: relevant.sort()})
    chunks.push({file, size: (await readFile(join(outDir, file))).length})
  }
  chunks.sort((a, b) => b.size - a.size || a.file.localeCompare(b.file, 'en'))
  return {
    dist: await fingerprint(outDir), initial: {entry, js, css, html: bytes(html), hintBytes: Buffer.byteLength(hints), list},
    eager: [...eager].sort(), lazy: lazy.sort((a,b) => a.file.localeCompare(b.file, 'en')),
    largestJs: chunks[0], over500k: chunks.filter(c => c.size > 500000), warnings,
  }
}

assert(['', '--files-only'].includes(process.argv[2] ?? '') && process.argv.length < 4)
const ticket = await scope()
if (process.argv[2] === '--files-only') {
  console.log(JSON.stringify({...ticket, files: changed()}, null, 2))
} else {
  const scratch = await mkdtemp(join(tmpdir(), 'v820b-closure-'))
  try {
    const baseRoot = join(scratch, 'pinned'), archive = join(scratch, 'base.tar')
    await mkdir(baseRoot)
    git('archive', '--format=tar', '--output=' + archive, pinned)
    execFileSync('tar', ['-xf', archive, '-C', baseRoot])
    await symlink(join(root, 'node_modules'), join(baseRoot, 'node_modules'), 'dir')
    const base = await auditOne(baseRoot, join(scratch, 'old-dist'), ticket.source)
    const candidate = await auditOne(root, join(scratch, 'new-dist'), ticket.source)
    assert.deepEqual(await scope(), ticket, 'Source changed during build')
    const a = base.initial, b = candidate.initial
    const delta = {hintBytes: b.hintBytes - a.hintBytes}
    for (const kind of ['entry','js','css','html'])
      for (const unit of ['raw','gzip']) delta[kind + (unit === 'raw' ? 'Raw' : 'Gzip')] = b[kind][unit] - a[kind][unit]
    delta.totalGzip = delta.jsGzip + delta.cssGzip + delta.htmlGzip
    delta.totalRaw = delta.jsRaw + delta.cssRaw + delta.htmlRaw
    const passed = !candidate.eager.length && candidate.lazy.length > 0 &&
      !candidate.over500k.length && !candidate.warnings.length && delta.entryRaw <= 0 &&
      delta.jsRaw <= 0 && delta.cssRaw <= 0 && delta.htmlRaw <= 0
    console.log(JSON.stringify({...ticket, base, candidate, delta, passed}, null, 2))
    if (!passed) process.exitCode = 1
  } finally {
    await rm(scratch, {recursive: true, force: true})
  }
}

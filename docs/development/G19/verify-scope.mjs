import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const base = '1e1e4fcdb9554bd7d76a9189deaaca1357ae5036'
const root = fileURLToPath(new URL('../../../', import.meta.url))
const { values } = parseArgs({ options: { 'baseline-dist': { type: 'string' }, 'candidate-dist': { type: 'string' } } })
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' })
const paths = [...new Set([
  ...git('diff', '--name-only', '--no-renames', '-z', base).split('\0'),
  ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0'),
].filter(Boolean))].sort()
const allowed = /^(?:src\/game\/(?:tower|treasures|combat|dao)\/|src\/rebuild\/(?:storage|runtime|features)\/|docs\/development\/G19\/)/
assert.deepEqual(paths.filter(path => !allowed.test(path)), [], 'outside the G19 whitelist')
git('merge-base', '--is-ancestor', base, 'HEAD')
git('diff', '--check', base)
git('diff', '--cached', '--check')

function manifest(dir) {
  const root = resolve(dir)
  return new Map(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(file => file.isFile())
    .map(file => {
      const path = join(file.parentPath, file.name)
      return [relative(root, path), createHash('sha256').update(readFileSync(path)).digest('hex')]
    }).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
}

const result = { base, changedPathCount: paths.length, changedPaths: paths }
if (values['baseline-dist'] || values['candidate-dist']) {
  assert(values['baseline-dist'] && values['candidate-dist'], 'pass both --baseline-dist and --candidate-dist')
  const before = manifest(values['baseline-dist'])
  const after = manifest(values['candidate-dist'])
  assert(before.size > 0 && after.size > 0, 'empty classic build')
  const difference = [...new Set([...before.keys(), ...after.keys()])]
    .filter(path => before.get(path) !== after.get(path))
  result.classicBuild = { before: before.size, after: after.size, difference }
  console.log(JSON.stringify(result, null, 2))
  assert.deepEqual(difference, [], 'classic build byte differences')
} else console.log(JSON.stringify(result, null, 2))

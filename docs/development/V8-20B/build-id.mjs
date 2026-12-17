import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import { readFile, readdir } from 'node:fs/promises'

export const pinned = 'e3e0b2ba61b1450a9144c4093c91240fef9ef2a3'
export const hash = bytes => createHash('sha256').update(bytes).digest('hex')

export async function fingerprint(dir) {
  const paths = (await readdir(dir, {recursive: true, withFileTypes: true}))
    .filter(d => d.isFile()).map(d => relative(dir, join(d.parentPath, d.name))).sort()
  // Vite --manifest creates an optional analysis-only record not requested by
  // production. Record its presence and hash, but compare shipped bytes only.
  const manifest = [], analysis = {}
  for (const file of paths) {
    const sha = hash(await readFile(join(dir, file)))
    if (file === '.vite/manifest.json') analysis[file] = sha
    else manifest.push(sha + '  ' + file + '\n')
  }
  return {files: manifest.length, sha256: hash(manifest.join('')), analysis}
}

// node scripts/research/v15-economy/replay.mjs <revision> <policy> <profile> <days> <output-dir>
// 历史驱动与样本只读。逐次独立进程运行，在临时目录装载对应版本的生产模块。
import { buildSync } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const [rev, policy, profile, days, dir] = process.argv.slice(2)
const refs = { V: '14891402409462bacffde61cc5507634e59dd128', A: 'c107946e178e926471e0008ad48a58512e967704',
  before: 'cb9f922e0dc31182eb3e9d04fde5afc5bc20dc00' }
assert(Object.hasOwn(refs, rev) || rev === 'current')
assert(['fixed15','reserve'].includes(policy))
const seed = { light: 29, regular: 13, active: 41 }[profile]
assert(seed && Number.isInteger(+days) && +days > 0 && +days <= 30)
const scratch = mkdtempSync(join(tmpdir(), 'v15-economy-'))
const out = resolve(dir, [rev,policy,profile].join('-'))
const read = file => readFileSync(file, 'utf8')
try {
  mkdirSync(out, { recursive: true })
  symlinkSync(resolve('node_modules'), join(scratch, 'node_modules'), 'dir')
  if (rev === 'current') symlinkSync(resolve('src'), join(scratch, 'src'), 'dir')
  else {
    const tar = execFileSync('git', ['archive', refs[rev], 'src'], { maxBuffer: 128 * 1024 ** 2 })
    execFileSync('tar', ['-xf', '-', '-C', scratch], { input: tar })
    if (rev === 'V') {
      mkdirSync(join(scratch, 'src/engine/progressionEconomy'), { recursive: true })
      const reserve = 'src/engine/progressionEconomy/reserve.ts'
      writeFileSync(join(scratch,reserve), read(reserve))
    }
  }
  const research = join(scratch, 'scripts/research')
  mkdirSync(join(research,'14g1'), { recursive: true })
  const driver = read('scripts/research/v13IdlePacingSim.ts')
  assert(driver.includes('vaultReserve() { return weaponReserve(get()) }'))
  const sim = policy === 'fixed15' ? driver.replace(/vaultReserve\(\) \{ return .*? \}/, 'vaultReserve() { return 15 }') : driver
  writeFileSync(join(research, 'v13IdlePacingSim.ts'), sim)
  // 保留全部重试，单独隔离剑匣消费。只在账变时观测，不调用随机或改变状态。
  const life = read('scripts/research/14g1/life.ts')
    .replace('const samples: unknown[] = []', 'const samples: unknown[] = [], trace: unknown[] = []')
    .replace('const before = tracked()', 'const before = tracked(), vault = get().swordVaultLevel')
    .replace('const after = tracked()', `const after = tracked()
      if (before.essence !== after.essence || before.draws > after.draws || before.stones > after.stones) {
        const s = get(), w = main(s)
        trace.push({sec: this.time, life: s.reincarnationCount+1, wave: s.bestTowerWave,
          lv: w?.enhance, stars: w?.stars, vault: s.swordVaultLevel, vaultPurchase: vault < s.swordVaultLevel,
          essence: [before.essence, after.essence], stonesDelta: after.stones-before.stones, drawsDelta: after.draws-before.draws})
      }`)
    .replace('...snap,', '...snap, drawsMade: this.draws * 10,')
  for (const field of ['trace: unknown[]', 'vault = get().swordVaultLevel', 'trace.push(', 'drawsMade:'])
    assert(life.includes(field), '缺少逐笔观测入口 ' + field)

  const outfile = join(scratch, 'life.mjs')
  buildSync({ stdin: { contents: life + '\nwriteFileSync(dir+"/transactions.json", JSON.stringify(trace))',
    resolveDir: join(research, '14g1'), loader: 'ts' }, outfile, platform: 'node', bundle: true,
    format: 'esm', packages: 'external', define: { 'import.meta.env.DEV': 'false' } })
  execFileSync(process.execPath, [outfile,out,profile,String(seed),days,'normal'], { stdio: 'inherit' })
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

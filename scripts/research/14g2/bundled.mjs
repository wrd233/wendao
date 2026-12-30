// Supplemental timing control for slower hosts. Run the same suites, including all timeouts,
// through esbuild's ESM bundle instead of Vite's per-module SSR transform. Never replaces npm test.
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, symlinkSync, rmSync } from 'node:fs'
import { resolve, relative, basename, join } from 'node:path'
const base = process.argv[2] && resolve(process.argv[2])
if (!base || !relative('.',base).startsWith('../')) throw Error('Supply an evidence directory outside this worktree')
mkdirSync(base,{recursive:true})
const dir = mkdtempSync(join(base,'standalone-'))
try {
  const files = ['engine/balanceAudit','engine/domainBudget','engine/natalCraft/combat/combat','store/grandTowerIntegration']
  for (const source of files) {
    await build({ entryPoints: ['src/'+source+'.test.ts'], bundle:true, format:'esm', platform:'node', packages:'external',
      outfile:join(dir,basename(source)+'.test.mjs'), target:'node24' })
  }
  symlinkSync(resolve('node_modules'),join(dir,'node_modules'),'dir')
  const r=spawnSync(process.execPath,[resolve('node_modules/vitest/vitest.mjs'),'run','--maxWorkers=1'],{
    cwd:dir,stdio:'inherit',env:process.env
  })
  process.exitCode = r.status ?? 1
} finally {
  rmSync(dir,{recursive:true,force:true})
}

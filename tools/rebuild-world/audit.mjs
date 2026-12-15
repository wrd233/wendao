import { loadDomains, root } from './server.mjs'
import { auditMap } from './audit-map.mjs'
import { auditBattleBook } from './audit-battle.mjs'
import { auditMigration } from './audit-migration.mjs'

const { world, migration } = await loadDomains()
const report = {
  world: await auditMap(world),
  battleBook: await auditBattleBook(world),
  migration: await auditMigration(migration, root),
  ok: true,
}
console.log(JSON.stringify(report, null, 2))

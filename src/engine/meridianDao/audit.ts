// Node 24：node src/engine/meridianDao/audit.ts。断言失败即抛错，不刷新预期。
import { runTrialAudit } from './sweep.ts'

console.log(JSON.stringify(runTrialAudit(), null, 2))

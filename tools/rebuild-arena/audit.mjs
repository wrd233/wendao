import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { loadDomains } from './server.mjs'
import { auditAtlas } from './audit-atlas.mjs'
import { auditEquipment } from './audit-equipment.mjs'
import { auditProof } from './audit-proof.mjs'
import { auditReplay, checkRecording } from './audit-replay.mjs'

const { values } = parseArgs({ options: { replay: { type: 'string' } } })
const { engine, content, graph } = await loadDomains()
const summary = values.replay !== undefined
  ? { recording: checkRecording(engine, JSON.parse(await readFile(values.replay, 'utf8'))) }
  : {
      atlas: auditAtlas(content),
      equipment: auditEquipment(content),
      proof: auditProof(content),
      replay: auditReplay(engine),
    }
console.log(JSON.stringify({ headlessModules: graph.length, ...summary, ok: true }, null, 2))

import { starStudy } from './stars'
import { fixture, N } from './lib'
import { STAR_CALL_POOLS } from '../../../../src/data/starGuardians'
import { starPoolUnlocked } from '../../../../src/engine/starGuardians/engine'
if (!starPoolUnlocked(fixture(),STAR_CALL_POOLS.standard.id)) throw new Error('new-game standard pool eligibility changed')
const n=process.argv[2]===undefined?N:Number(process.argv[2])
if(!Number.isSafeInteger(n)||n<1||n>N) throw new Error('sample size 1–10000; published result uses the default 10000')
process.stdout.write(JSON.stringify(starStudy(n),null,2)+'\n')

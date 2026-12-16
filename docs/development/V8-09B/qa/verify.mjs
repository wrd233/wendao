import {resolve} from 'node:path';
import {execute} from './driver.mjs';
import {via} from './guides.mjs';

import {chart, veiled} from './chart.mjs'
import {laws} from './laws.mjs'
import {journey} from './journey.mjs'

import {baseline} from './legacy.mjs'
const [phase, base, current=base] = process.argv.slice(2);
await execute(phase,resolve(base),resolve(current),phase==='base'?[['legacy',baseline],...via]:[['journey',journey,'garden'],['chart',chart],['laws',laws],['veiled',veiled,'young',true],...via]);

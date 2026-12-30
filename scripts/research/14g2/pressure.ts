import { testPressure } from 'v13-driver'
import { write, assert } from './lab'
const rows = []
for (const d of [2,4,6,8,10,11,12]) {
  const results = [testPressure(d,false,false),testPressure(d,true,false),testPressure(d,true,true)]
  console.log(d,...results.map(r => r.wins))
  rows.push({ d, results })
}
write('pressure.json', rows)
assert(rows.every(r=>r.results[0].wins < 10 && r.results[2].wins >= 25))

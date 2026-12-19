import {run} from './run.mjs'
const r=await run(JSON.parse(process.argv[2]));console.log(JSON.stringify({stop:r.stop,stage:r.stage,life:r.life,losses:r.losses,adopted:r.adopted}))

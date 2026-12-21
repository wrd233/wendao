import { engine } from './probe.mjs'
const { createInitialState, makeHordeSetup, createArena, stepArena } = await engine()
for (const form of ['sword', 'blade', 'thunder', 'gu', 'star'])
  for (const floor of [4, 5]) {
    const row = []
    for (const realmIndex of [1, 2]) {
      const setup = makeHordeSetup(
        {
          ...createInitialState(17),
          realmIndex,
          ...(process.env.CYCLE
            ? {
                unlockedMeridians: [
                  'dantian',
                  'qi_1',
                  'qi_2',
                  'sword_1',
                  'sword_2',
                  'spirit_1',
                  'spirit_2',
                  'small_cycle',
                ],
              }
            : {}),
        },
        { form, stance: 'A', auto: true },
        floor,
      )
      const s = createArena(setup)
      while (s.status === 'running') stepArena(s)
      row.push([setup.player.attack, s.tick, s.status])
    }
    console.log(form, floor, row)
  }

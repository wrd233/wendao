import assert from 'node:assert/strict'

// Independent expectations from P3–P4 and Q1–Q3. No default regeneration.
export function auditBattleBook(world) {
  const cause = { shortage: true, grievance: false, allies: true, attack: 100, defense: 100,
    strongRelief: false, mobilized: true, truce: false }
  const scores = [79, 80, 119, 120].map(attack => world.assessWar({ ...cause, attack }).score)
  assert.deepEqual(scores, [0, 4, 4, 6])
  assert.equal(world.assessWar(cause).allowed, true)
  for (const blocked of [{ truce: true }, { mobilized: false }, { shortage: false }, { strongRelief: true }]) {
    assert.equal(world.assessWar({ ...cause, ...blocked }).allowed, false)
  }
  const atlas = world.fieldAtlas()
  assert.equal(atlas.length, 42)
  for (const { mapId, duration, nodes } of atlas) {
    const field = world.replayField({ mapId, mode: 'trial' }, 1)
    assert.deepEqual([field.width, field.height, field.stepMs, field.duration], [200, 126, 20, duration])
    assert.equal(Object.keys(field.nodes).length, nodes)
  }
  const jade = { mode: 'trial', mapId: 'jade_spring',
    body: { id: '沈砚', node: 'tower', realm: 5, health: 1000, shield: 0 },
    exercise: [{ node: 'tower', owner: 'enemy', troops: 12 }, { node: 'home', owner: 'player', troops: 13 }] }
  const strikes = [{ frame: 60, damage: 480 }, { frame: 120, damage: 420 }].map(s => ({
    ...s, phase: 'normal', target: 'tower', id: String(s.frame),
  }))
  const capture = { ...jade, strikes }
  const groups = [false, true].map(withGeneral => {
    const expected = withGeneral ? [[480, 300, 2, 30, 10], [420, 0, 6, 0, 4]]
      : [[480, 0, 6, 30, 6], [420, 0, 6, 0, 0]]
    const project = s => [s.damage, s.absorbed, s.lost, s.carry, s.remaining]
    const projection = world.jadeBattle(withGeneral)
    assert.equal(projection.unitHp, 75)
    assert.deepEqual(projection.steps.map(project), expected)
    const input = { ...capture, generals: withGeneral ? [{ node: 'tower', hp: 300 }] : [] }
    const field = world.replayField(input, 50)
    assert.deepEqual(field.strikes.map(project), expected)
    assert.equal(field.nodes.tower.troops, withGeneral ? 4 : 0)
    assert.deepEqual(field.rewards, [])
    return { withGeneral, unitHp: projection.unitHp, steps: field.strikes.map(project) }
  })
  assert.deepEqual(world.replayField(capture, 199).flags, [])
  const flags = world.replayField(capture, 200).flags
  assert.deepEqual(flags, [{ node: 'tower', tick: 200 }])
  assert.deepEqual(world.replayField(jade, 99).counters, [])
  const counter = world.replayField(jade, 100).counters[0]
  assert.deepEqual(counter, { node: 'tower', tick: 100, raw: 360, absorbed: 0, lost: 360 })
  const dispatch = world.replayField({ ...jade,
    commands: [{ afterTick: 0, kind: 'dispatch', from: ['home'], to: 'west', ratio: .5 }] }, 1).dispatches[0]
  assert.deepEqual([dispatch.sent, dispatch.left], [6, 7])
  const losses = world.casualties(81, 8, world.casualties(19, 8))
  assert.deepEqual(losses, { wounded: 4, dead: 1, remainder: 0 })
  assert.deepEqual(world.casualties(100, 8, losses, true), losses)
  const sect = { kind: 'conquest', defeated: true, mandate: true, territory: ['玉壶'], residents: ['药户'],
    covenants: ['给药'], unpaid: 7, privateGoods: ['候潮'], teachings: ['回潮'], independent: ['外山'], agreedReturn: ['玉壶'] }
  const peace = world.decideFate(sect, { kind: 'peace', truceMonths: 12 })
  assert.deepEqual([peace.returned, peace.truceMonths], [['玉壶'], 12])
  const receive = world.decideFate(sect, { kind: 'receive' })
  assert.deepEqual(receive.inherited, { residents: ['药户'], covenants: ['给药'], unpaid: 7 })
  assert.deepEqual(receive.privateTransfer, [])
  const dissolve = world.decideFate(sect, { kind: 'dissolve', checkedBranches: ['外山'] })
  assert.deepEqual([dissolve.deaths, dissolve.retainedTeachings, dissolve.independent], [[], ['回潮'], ['外山']])
  assert.throws(() => world.decideFate({ ...sect, kind: 'rescue' }, { kind: 'receive' }))
  const before = world.jingheChronicle({ year: 49, month: 7 })
  assert.deepEqual(before.entries.map(e => e.id), ['gift'])
  const book = world.jingheChronicle()
  const dates = book.entries.map(e => [e.id, e.occurred.year, e.learned.year])
  assert.deepEqual(dates, [['gift', 5, 5], ['stele', 42, 49]])
  assert.equal(book.entries[1].learned.month, 8)
  assert.match(book.entries[1].source, /碑/)
  assert.equal(Object.keys(book.columns).length, 5)
  const clues = ['深渊星孔', '北崖拓片', '旧观守书', '水印']
  assert.deepEqual(world.identityStory([clues[0], ...clues.slice(0, 3)]).hypotheses, [])
  const hypotheses = world.identityStory(clues).hypotheses
  assert.deepEqual(hypotheses, ['猜测：有人补过', '猜测：此书原有两面'])
  const occurrence = { id: 'trial', status: 'trial', category: 'victory', life: 1, occurred: { year: 1, month: 1 },
    accounts: [{ reader: '沈砚', title: '冰解', source: '试影', evidence: 'event:试影', learned: { year: 1, month: 1 }, text: '若胜' }] }
  const shadowPage = world.readChronicle([occurrence, { ...occurrence, id: 'future', status: 'draft' }], '沈砚', { year: 1, month: 1 })
  assert.deepEqual(shadowPage.entries, [])
  assert.equal(shadowPage.trials[0].realVictory, false)
  return { scores, maps: atlas.length, grid: [200, 126], stepMs: 20,
    jade: { columns: ['实伤', '将挡', '兵损', '余伤', '余兵'], groups, flags, counter, dispatch },
    losses, dispositions: [peace.kind, receive.kind, dissolve.kind], dates, beforeRead: before.entries.map(e => e.id),
    learnedMonth: book.entries[1].learned.month, hypotheses, trialVictory: false }
}

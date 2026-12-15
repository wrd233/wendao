import assert from 'node:assert/strict'

function decisionChecks(s) {
  const [guard, rescue, handover] = ['guard', 'rescue', 'handover'].map(s.qingxuanChoice)
  assert.deepEqual([guard.scores.guard, rescue.scores.guard, rescue.scores.rescue], [7, 1, 6])
  assert.deepEqual([guard.choice, rescue.choice, handover.choice], ['guard', 'rescue', 'handover'])
  assert.deepEqual([rescue.breaches, rescue.disobeys, handover.breaches], [true, true, false])
  assert.equal(guard.scoresWithoutOrder.guard, 4)
  assert.equal(rescue.scoresWithoutOrder.guard, -2)
  assert.equal(rescue.scoresWithoutOrder.rescue, 6)
  assert.deepEqual([guard, rescue, handover].map(step => step.withoutOrder), ['guard', 'rescue', 'handover'])
  for (const d of [guard, rescue, handover]) assert.doesNotMatch(d.reason, /好感|[0-9]|分数/)
  const cases = ['repeat', 'public', 'counter', 'private']
  const answers = cases.map(c => s.recognitionExample(c).recognized)
  assert.deepEqual(answers, [false, false, false, true])
  const seats = s.seatExample()
  assert.deepEqual(seats, [3, 4, 4, 5, 5, 6, 6])
  const proof = { mutual: true, sharedEvent: '同夜', method: '护舟', authorized: true, knewBefore: false }
  const school = ['甲', '乙', '丙'].reduce((prev, id) => s.admitPupil(prev, id, proof), s.emptySchool())
  for (const status of ['expelled', 'deceased']) {
    const dismissed = s.dismissPupil(school, '甲', status)
    assert.throws(() => s.admitPupil(dismissed, '丁', proof))
  }
  return { guard, rescue, handover, recognition: Object.fromEntries(cases.map((c, i) => [c, answers[i]])), seats }
}

function grantChecks(s, assets, contracts) {
  const rows = []
  for (const [policy, approved, balance, places] of [
    ['council', false, 1000, 16], ['autonomy', false, 1000, 16], ['founder', true, 200, 3],
  ]) {
    const f = s.beginFund(policy)
    const order = s.makeOrder(f, 800)
    const plan = s.planGrant(f, order)
    assert.equal(plan.approved, approved)
    const published = JSON.parse(JSON.stringify(plan.next))
    const record = contracts.decodeWorld(contracts.encodeWorld(published.book.world))
    const { assets: inventory, ...noSnapshot } = record
    const rebuilt = assets.rebuild(noSnapshot, published.book.history)
    assert.ok(rebuilt.ok)
    assert.ok(contracts.sameWorld(record, rebuilt.world))
    assert.ok(assets.reconcile(published.book).ok)
    const actual = assets.inspect(published.book, f.purse, f.owner)
    assert.equal(actual.owner, true)
    assert.equal(actual.free.value, String(balance))
    assert.equal(s.treasuryView(published).places, places)
    assert.equal(inventory.reduce((v, item) => v + Number(item.quantity.value), 0), 1000)
    const received = inventory.filter(a => a.title.kind === 'sole' && a.title.owner === order.recipient)
      .reduce((v, a) => v + Number(a.quantity.value), 0)
    assert.equal(received, approved ? 800 : 0)
    const repeat = s.planGrant(published, order)
    assert.equal(repeat.kind, approved ? 'replay' : 'rejected')
    assert.deepEqual(repeat.next, published)
    if (!approved) assert.deepEqual(published, f)
    rows.push({ policy, approved, balance, received, places, movements: published.book.history.length,
      reason: plan.reason, rebuilt: true })
  }
  const publicFund = s.beginFund('council')
  const tie = { ...publicFund, yes: publicFund.elders.slice(0, 2) }
  assert.ok(s.planGrant(tie, s.makeOrder(tie, 200)).approved)
  assert.ok(!s.planGrant(tie, s.makeOrder(tie, 201)).approved)
  assert.ok(s.planGrant(publicFund, s.makeOrder(publicFund, 500)).approved)
  const { founder, sword, student } = s.demoAccounts
  const terms = { kind: 'loan', item: sword, actor: founder, to: student, purpose: '守阵', until: 360000, operation: 'op:借' }
  const borrowed = s.handItem(s.custodyExample(), terms)
  assert.equal(assets.inspect(borrowed.book, sword, student).dispose, false)
  const back = s.returnItem(borrowed, sword, student, 'op:还')
  const given = s.handItem(back, { ...terms, kind: 'gift', operation: 'op:赠' })
  assert.throws(() => s.returnItem(given, sword, founder, 'op:冒领'))
  const left = s.retireMember(s.retireMember(given, 'expel-pupil'), 'leave-sect')
  assert.equal(assets.inspect(left.book, sword, student).owner, true)
  assert.deepEqual(left.methods, given.methods)
  return rows
}

function assignmentChecks(s) {
  const actual = s.hallExample()
  assert.deepEqual(actual, { mining: 6, training: 12, beds: 2, privatePaid: 3, publicPaid: 7, tenths: 0 })
  const shift = { from: 0, to: 3600000, people: 1, station: true, authorized: true }
  const training = s.mineOrTrain(s.beginTeam('guard', { faith: 35998 }), shift)
  assert.equal(training.faith, 36000)
  const expedition = s.departForGoods(s.beginTeam('expedition'),
    { from: 0, routeMs: 600000, reachable: true, id: '渡', cargo: 10, stock: 10 })
  assert.equal(s.finishTrip(expedition, 599999).gross, 0)
  assert.equal(s.finishTrip(expedition, 600000).gross, 10)
  let team = s.beginTeam('mine')
  for (let i = 1; i <= 100; i++) {
    team = s.awardTeam(team, 1)
    assert.equal(team.privatePaid * 10 + team.tenths, 3 * i)
    assert.equal(team.privatePaid + team.publicPaid, i)
  }
  const veins = s.hourlyVeins()
  assert.equal(veins.length, 16)
  const jade = s.veinExample()
  assert.deepEqual(jade, { first: 10.8, second: 10.8 })
  for (const v of veins) {
    const a = { id: v.id, from: 0, to: 3600000, controller: '甲', intact: true }
    const [whole] = s.veinLedger([a])
    assert.equal(whole.stonesMicro, String(v.stonesMicro))
    assert.deepEqual([whole], s.veinLedger([{ ...a, to: 1391793 }, { ...a, from: 1391793 }]))
    assert.deepEqual(s.veinLedger([{ ...a, intact: false }]), [])
  }
  return { ...actual, veins: veins.length, jade, carrySteps: team.gross, cappedFaith: training.faith }
}

function decadeChecks(s) {
  const evidence = { year: 10, heir: false, land: false, provisions: false, teaching: false }
  const history = s.lifecycleExample()
  assert.ok(!history.privateReturn && history.publicReturn)
  const after = [false, true].map(released => {
    const first = s.decade({ ...s.beginLineage(), released }, evidence)
    assert.equal(first.branches.filter(b => b.lost).length, 1)
    return s.decade(first, { ...evidence, year: 20 }).status
  })
  assert.deepEqual(after, ['pending', 'remnant'])
  return { ...history, after }
}

export function auditSect(sect, assets, contracts) {
  return { people: decisionChecks(sect), grants: grantChecks(sect, assets, contracts),
    halls: assignmentChecks(sect), lineage: decadeChecks(sect) }
}

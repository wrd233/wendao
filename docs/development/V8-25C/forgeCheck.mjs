import assert from 'node:assert/strict';
import fs from 'node:fs';
export function review(report) {
  const { log, errors } = report;
  const at = (name) => log.find((x) => x.name === name);
  const installed = (name) => {
    const b = at(name).book;
    assert.equal(b.contract, at('start').book.contract);
    return b.items.find((x) => x.id === b.contract).installed;
  };
  assert.deepEqual(errors, []);
  assert.match(at('untethered').text, /接力要用牵引/);
  assert.match(at('nohold').text, /先蓄力/);
  assert.match(at('overload').text, /超出承载/);
  assert.match(at('drag').text, /分枝 2/);
  assert.deepEqual(at('forecast').herbs, at('start').herbs);
  assert.deepEqual(installed('forecast'), installed('start'));
  for (const name of ['relay', 'fold', 'counterbeat', 'zero']) {
    const before = name + 'Edit',
      cancel = name + 'Cancel',
      after = name + 'Applied',
      reload = name + 'Reload';
    assert.deepEqual(at(cancel).herbs, at(before).herbs);
    assert.deepEqual(installed(cancel), installed(before));
    assert.deepEqual(installed(after), installed(reload));
    assert.deepEqual(at(after).herbs, at(reload).herbs);
    const { shape, sources } = installed(reload);
    const delta = (k) => at(before).herbs[k] - at(after).herbs[k];
    assert.equal(delta('green_spirit_grass'), 1);
    assert.equal(delta('corrosive_vine'), Number(name === 'relay' || name === 'fold'));
    assert(at(after).debit, '缺少本次收支');
    {
      const billing = at(after).debit;
      for (const [k, label] of [
        ['green_spirit_grass', '青灵草'],
        ['corrosive_vine', '蚀骨毒藤'],
      ]) {
        if (delta(k))
          assert(billing.includes(label + '　' + at(before).herbs[k] + ' → ' + at(after).herbs[k]));
        else assert(!billing.includes(label));
      }
    }
    assert.equal(shape.branches, 1);
    assert.equal(shape.payload, name === 'relay' || name === 'zero' ? 'native' : 'thunder');
    if (name === 'zero' || name === 'counterbeat') {
      assert.equal(shape.route, 'crossing');
      assert.equal(shape.trigger, 'return');
      assert.equal(shape.aim, 'crowd');
    }
    if (name === 'relay') {
      assert.equal(shape.aim, 'relay', '接力丢失');
      assert(shape.tether);
    }
    if (name === 'fold') assert.equal(shape.route, 'fold', '折返丢失');
    if (name === 'counterbeat') {
      assert.equal(shape.timing, 'counterbeat', '候招丢失');
      assert(shape.hold > 0);
    }
    const label = { counterbeat: '候招', relay: '接力', fold: '折返', zero: '不引雷' }[name];
    assert(at(cancel).text.includes(label));
    assert(at(reload).text.includes(label));
    assert.equal(sources.length, shape.payload === 'native' ? 0 : 1);
  }
}
if (process.argv[1]?.endsWith('/forgeCheck.mjs')) {
  for (const end of ['phone', 'desktop']) {
    const report = JSON.parse(fs.readFileSync(process.argv[2] + '/' + end + '.json'));
    review(report);
    for (const name of ['foldReload', 'foldApplied']) {
      const b = report.log.find((x) => x.name === name).book;
      b.items.find((x) => x.id === b.contract).installed.shape.route = 'sealed';
    }
    assert.throws(() => review(report), /折返丢失/);
    console.log(end, '四组改招与取消、持久化及故障对照通过');
  }
}

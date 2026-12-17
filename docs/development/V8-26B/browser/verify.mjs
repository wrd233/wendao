// Production page evidence, not a UI simulation. --check reads original media + both state authorities.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const argv = process.argv.slice(2),
  here = path.dirname(fileURLToPath(import.meta.url)),
  // This delivery has three actual frozen products. A future fourth must be explicitly sampled.
  integration = !argv.includes('--four-cut'),
  phases = integration
    ? ['baseline', 'first', 'r2-integration']
    : ['baseline', 'first', 'r2-integration', 'final'],
  release = phases.at(-1),
  receiptName = integration ? 'r2-observed.json' : 'observed.json',
  devices = ['desktop', 'phone'],
  seeds = [17, 42, 73],
  modes = ['rich', 'eco', 'still'];
const wood = 'old:relic_wooden_sword',
  silk = 'r1',
  w = 'relic_wooden_sword',
  k = 'relic_silk_sword';
const read = (p) => JSON.parse(fs.readFileSync(p)),
  sha = (v) => createHash('sha256').update(v).digest('hex'),
  file = (p) => sha(fs.readFileSync(p));
const deep = (x, y, why) => assert.deepEqual(x, y, why);
const knownEofChanges = new Set();
function dataPath(root, head, ...rest) {
  if (!integration) return path.join(root, head, ...rest);
  if (head === 'study-final') return path.join(root, 'r2-study', ...rest);
  if (head === 'cold-tail-final') return path.join(root, 'cold-tail-r2', ...rest);
  if (
    ['final-natural', 'final-quota', 'final-seat', 'power-phone', 'power-desktop', 'native-final'].includes(
      head,
    ) ||
    head.startsWith('unvisited-final-')
  )
    return path.join(root, 'r2-extra', head, ...rest);
  return path.join(root, head, ...rest);
}
function receipt(s) {
  return [
    s.towerInk.bouts,
    s.equippedBySlot.weapon,
    s.relicLifetime?.slots?.weapon ?? null,
    (s.relicLifetime?.items ?? []).map((o) => [o.id, o.used]),
    s.spiritStones,
    s.herbs.green_spirit_grass,
    s.herbs.corrosive_vine,
    s.ownedRelics,
  ];
}
function collect(root, phase, device, seed) {
  const p = dataPath(root, phase, device + '-' + seed),
    a = read(p + '/observations.json');
  assert(a.flowComplete, 'incomplete real flow');
  assert.equal(a.seed, seed);
  assert.equal(a.device, device);
  assert.deepEqual(a.errors, []);
  assert(a.console.every((x) => x[1] !== 'error'));
  const moves = a.actions.flatMap((x) => x.events);
  assert(a.actions.every((x) => x.events.length > 0));
  assert(moves.every((x) => x.trusted && x.pointer === (device === 'phone' ? 'touch' : 'mouse')));
  for (const [name, hash] of a.hashes) assert.equal(file(path.join(p, name)), hash, name);
  const init = seed ? file(p + '/initial.v21.json') : null;
  assert.equal(init, a.initialSHA ?? null);
  assert.equal(!!init, !!seed);
  const timeline = {};
  for (const st of a.steps) {
    const g = read(p + '/' + st.name + '.live.json'),
      d = read(p + '/' + st.name + '.v21.json');
    assert.equal(g.schemaVersion, 21);
    assert.equal(d.schemaVersion, 21);
    assert.equal(st.original, g.relicLifetime?.slots?.weapon ?? null);
    assert.equal(st.slot, g.equippedBySlot.weapon);
    timeline[st.name] = {
      live: receipt(g),
      disk: receipt(d),
      carriers: st.carriers.map((c) => c.id),
      outcome: st.outcome ?? null,
    };
  }
  const of = (n) => read(p + '/' + n + '.live.json');
  assert.equal(of('00-home').towerInk.bouts, 0);
  assert.equal(of('01-qi').mainQuest.meditate, 'claimed');
  assert(
    !of('00-home').unlockedMeridians.includes('qi_1') && of('03-opened').unlockedMeridians.includes('qi_1'),
  );
  const fifth = of('07-five').relicLifetime.items;
  assert.match(fifth.find((x) => x.id === silk).source, /^tower:4:/);
  assert.match(fifth.find((x) => x.id === 'r2').source, /^tower:5:/);
  const clip = JSON.parse(
      execFileSync(
        'ffprobe',
        [
          '-v',
          'error',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=width,height,codec_name,avg_frame_rate:format=duration',
          '-of',
          'json',
          p + '/continuous.webm',
        ],
        { encoding: 'utf8' },
      ),
    ),
    t = clip.streams[0],
    dur = Number(clip.format.duration);
  assert.equal(t.codec_name, 'vp8');
  deep([t.width, t.height], device === 'phone' ? [390, 844] : [800, 500]);
  assert.equal(t.avg_frame_rate, '25/1');
  assert(
    dur * 1000 >= 0.9 * a.elapsedMs && dur * 1000 <= 1.2 * a.elapsedMs,
    'continuous wall clock vs video',
  );
  assert.equal(a.videoBytes, fs.statSync(p + '/continuous.webm').size);
  return {
    phase,
    device,
    seed,
    init,
    dist: a.distSHA,
    browser: a.browser,
    viewport: a.viewport,
    actions: moves.length,
    photos: a.hashes.filter((x) => x[0].endsWith('.jpg')).length,
    footprint: a.cold.timings.map((r) => [r.path, r.decodedBodyBytes]),
    responseBody: a.cold.observedTimingBodies,
    trace: file(p + '/input-trace.zip'),
    movie: file(p + '/continuous.webm'),
    seconds: dur,
    keyframes: timeline,
  };
}
function check(x) {
  const { seed, device, keyframes: t } = x,
    pick = seed === 42 ? wood : silk,
    final = seed === 42 || seed === 73 ? wood : silk,
    origin = t['07-five'].live;
  assert(x.actions >= 15 && x.photos >= 19 && x.seconds > 5);
  deep(x.viewport, device === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 });
  if (seed) deep(origin.slice(4, 7), [405, 8, 4], 'combined base exact F5 award, not old separate C 9/3');
  const checkRow = (key, id, n, increment) => {
    const { live, disk, carriers } = t[key],
      species = id === wood ? w : k;
    for (const r of [live, disk]) {
      assert.equal(r[1], species, 'wrong species ' + key);
      assert.equal(r[2], id, 'wrong original ' + key);
      deep(
        r[3],
        [
          [wood, 5 + (id === wood ? increment : 0)],
          [silk, id === silk ? increment : 0],
          ['r2', 0],
        ],
        'wrong-beneficiary ' + key,
      );
      deep(r.slice(4), origin.slice(4), 'repeat payout ' + key);
    }
    assert.equal(live[0], n);
    deep(carriers, [id]);
  };
  for (const a of ['07-five', '08-compare', '09-trial']) checkRow(a, wood, 5, 0);
  checkRow('10-decision', pick, 5, 0);
  if (seed === 73) checkRow('11-undo', wood, 5, 0);
  for (const [a, n, z] of [
    ['12-rematch-live', 6, 0],
    ['13-rematch', 6, 1],
    ['14-manual', 6, 1],
    ['15-loss', 7, 2],
    ['16-retry-live', 8, 2],
    ['17-retry-loss', 8, 3],
    ['19-reloaded', 8, 3],
  ])
    checkRow(a, final, n, z);
  for (const [name, r] of [
    ['07-five', 'win'],
    ['13-rematch', 'win'],
    ['15-loss', 'loss'],
    ['17-retry-loss', 'loss'],
  ]) {
    const o = t[name].outcome;
    assert.equal(o.outcome, r);
    assert.equal(+o.floor, 5);
    assert(+o.ticks > 0);
  }
}
// This never congratulates the B transaction for a failed legacy A action.
// Recompute the expected failure from the actual V21 and Zustand snapshots; no boolean-only recording.
function seatResult(root, folder, d) {
  const p = dataPath(root, folder, d),
    s = read(p + '/seat.json');
  assert(
    s.ok && !s.errors.length && s.events.every((e) => e[0] && e[1] === (d === 'phone' ? 'touch' : 'mouse')),
  );
  assert(
    s.events.some((e) => String(e[2]).includes('卸下')),
    'actual visible legacy button was not pressed',
  );
  const rows = s.snapshots.map((x) => {
    const live = read(p + '/' + x.name + '.live.json'),
      disk = read(p + '/' + x.name + '.v21.json');
    assert.equal(disk.schemaVersion, 21);
    assert.equal(file(p + '/' + x.name + '.v21.json'), x.storage);
    deep([live.saveStatus, live.equippedBySlot.weapon, live.relicLifetime.slots.weapon ?? null], x.live);
    deep([disk.equippedBySlot.weapon, disk.relicLifetime.slots.weapon ?? null], x.disk);
    assert(fs.statSync(p + '/' + x.name + '.jpg').size > 5000);
    return x;
  });
  const [a, b, c, z] = rows;
  assert.equal(a.live[2], wood);
  assert.equal(b.storage, a.storage);
  assert(b.tries > 0);
  deep(b.credits, a.credits);
  const atomic =
    b.live[1] === a.live[1] && b.live[2] === a.live[2] && c.disk[0] === a.disk[0] && z.disk[1] === a.disk[1];
  assert.equal(s.oldStoreAtomic, atomic);
  return {
    folder,
    d,
    atomic,
    fixture: s.fixtureSHA,
    stages: rows.map((x) => [x.name, x.live, x.disk]),
    gestures: s.events.length,
    movie: file(p + '/continuous.webm'),
    trace: file(p + '/trace.zip'),
  };
}
// Compare actual settled event streams, not UI text, styling nor projected damage.
function studyResult(root, d) {
  const p = dataPath(root, 'study-final', d),
    s = read(p + '/session.json');
  assert(s.ok && !s.errors.length);
  const manifest = read(dataPath(root, 'study-final', 'sources.json'));
  assert.equal(sha(JSON.stringify(manifest)), s.manifest);
  if (argv.includes('--source')) {
    const tree = argv[argv.indexOf('--source') + 1];
    assert(path.isAbsolute(tree));
    for (const [f, h] of manifest) {
      const target = f === '<stdin>' ? path.join(here, 'study.ts') : path.resolve(tree, f.split('?')[0]);
      const actual = file(target);
      // The final tracked source trimmed one terminal blank line after R2 sampling.
      // This explicit opt-in accepts only this exact path, both named byte hashes,
      // and the exact single LF edit. All other differences remain hard errors.
      if (
        actual !== h && argv.includes('--allow-checked-eof') &&
        f === 'src/engine/natalCraft/lifetime/memory26.ts' &&
        actual === 'f4379574e7d7ce7dfebfde6d330adf0f5a6861bd383f514f7cfae139c19b1141' &&
        h === '2126b2dfe60b70e3171ecd1b4548e319b20352a1f93f12ef0bbbc248c2650570' &&
        sha(Buffer.concat([fs.readFileSync(target), Buffer.from('\n')])) === h
      ) {
        knownEofChanges.add(f);
      } else assert.equal(actual, h, 'study manifest differs from supplied final checkout: ' + f);
    }
  }
  let dig = (x) => sha(JSON.stringify(x));
  for (const [key, h] of s.shots) assert.equal(file(p + '/' + key + '.jpg'), h);
  for (const [key, h] of s.versions) assert.equal(file(p + '/' + key + '.v21.json'), h);
  assert(
    s.events.length >= 19 &&
      s.events.every((x) => x.trusted && x.kind === (d === 'phone' ? 'touch' : 'mouse')),
  );
  const st = (n) => read(p + '/' + n + '.json'),
    v = (n) => read(p + '/' + n + '.v21.json');
  const a = st('00-initial'),
    b = st('04-unpaid-trial'),
    paid = st('05-learn'),
    hit = st('07-real-fifth'),
    un = st('09-unfit'),
    back = st('11-free-refit'),
    swap = st('12-second-hand'),
    restore = st('13-return-to-recall'),
    end = st('14-both-lessons-reloaded');
  deep(a.objects.find((x) => x[0] === 'r1').slice(0, 3), ['r1', k, 'tower:4:0:0:tower:4:frontier:0']);
  assert(a.reforged === null && a.study.learned.length === 0);
  const quote = st('03-quote');
  assert(quote.ok && quote.unchanged);
  assert(
    st('02-declined').unchanged &&
      !st('02-declined').refused.ok &&
      st('01-not-owned').response.reason === 'missing-source',
  );
  deep(b.opening.before.enemy, b.opening.after.enemy);
  assert(b.readOnly && b.unpaid.reason === 'not-confirmed');
  deep(v('00-initial'), v('04-unpaid-trial'));
  const refused = st('04a-disk-refused'),
    recovered = st('04b-disk-recovered');
  assert(refused.attempts.length && refused.unchanged && !refused.rejected.ok && refused.receipt === null);
  assert.equal(refused.after.ready, 'unavailable');
  deep(refused.after.study.learned, []);
  deep([refused.after.stones, refused.after.ess], [refused.before.stones, refused.before.ess]);
  deep(v('04a-disk-refused'), v('04-unpaid-trial'));
  assert.equal(recovered.ready, 'ready');
  assert.equal(recovered.stones, a.stones);
  deep(recovered.study.learned, []);
  deep(st('04d-retrial').after.record, b.after.record);
  deep(v('05-learn'), v('06-repeat'));
  assert(st('06-repeat').res.duplicate);
  deep([paid.before.stones - paid.after.stones, paid.before.ess - paid.after.ess], [48, 4]);
  deep(a.objects, paid.after.objects);
  assert.equal(paid.after.reforged.originId, 'r1');
  assert.equal(paid.after.reforged.recipientId, wood);
  assert.equal(paid.after.reforged.key, 'silk-recall');
  assert.equal(hit.comparison, 'matched');
  assert.equal(hit.detail.source, 'accepted-turn-replay');
  deep(hit.detail.view, b.after.record);
  deep(hit.kernel, b.after.result);
  const casts = (x) => x.traces.filter((t) => t.why === 'recall-to-moving-grip' && t.objectId === wood);
  assert(!casts(b.before.record).length && casts(hit.detail.view).length > 0);
  assert.equal(hit.after.bouts, hit.before.bouts + 1);
  assert.equal(
    hit.after.objects.find((x) => x[0] === wood)[3] - hit.before.objects.find((x) => x[0] === wood)[3],
    1,
  );
  assert.equal(hit.after.objects.find((x) => x[0] === 'r1')[3], 0);
  deep(un.after.objects, un.before.objects);
  assert.equal(un.after.reforged, null);
  assert.equal(un.after.study.learned.length, 1);
  deep(back.debit.changes, []);
  assert.equal(swap.after.reforged.key, 'iron-set');
  assert.equal(swap.after.study.learned.length, 2);
  deep(restore.debit.changes, []);
  assert.equal(end.reforged.key, 'silk-recall');
  assert.equal(end.study.learned.length, 2);
  return {
    d,
    fixture: s.fixture,
    manifest: s.manifest,
    trusted: s.events.length,
    movie: file(p + '/continuous.webm'),
    trace: file(p + '/trace.zip'),
    cost: [48, 4],
    source: 'r1',
    beneficiary: wood,
    real: [hit.kernel.won, hit.kernel.ticks],
    realOrder: hit.detail.view.order.length,
    turns: casts(hit.detail.view).map((f) => [f.tick, f.root]),
    traceBefore: dig(b.before.record.traces),
    traceAfter: dig(b.after.record.traces),
    lessons: end.study.learned.map((x) => x.key),
  };
}
function aux(root) {
  const p = (...a) => dataPath(root, ...a),
    power = [],
    q = [],
    native = [],
    seats = [],
    study = [],
    basePower = [],
    baseNative = [];
  const f = (a, k) => a.steps.find((x) => x.k === k);
  for (const d of devices) {
    for (const folder of ['base-seat', 'final-seat']) seats.push(seatResult(root, folder, d));
    study.push(studyResult(root, d));
    for (const intro of ['power-base-', 'power-'])
      for (const m of modes) {
        const dir = p(intro + d, d + '-17-offline-' + m),
          a = read(dir + '/actions.json');
        assert(a.ok && !a.errors.length);
        const on = f(a, '01-online'),
          off = f(a, '02-offline'),
          net = f(a, 'network-cut-warmed-route');
        const v = (x) => [x.floor, x.first, x.result, x.ticks, x.hp, x.foe];
        const s1 = receipt(read(dir + '/01-online.v21.json')),
          s2 = receipt(read(dir + '/02-offline.v21.json'));
        deep(v(on), v(off));
        assert.equal(s1[2], 'r1');
        assert.equal(s2[2], 'r1');
        assert.equal(s2[0] - s1[0], 1);
        deep(s1[3], [
          [wood, 5],
          [silk, 1],
          ['r2', 0],
        ]);
        deep(s2[3], [
          [wood, 5],
          [silk, 2],
          ['r2', 0],
        ]);
        deep(s1.slice(4), s2.slice(4));
        assert(net.fromServiceWorker > 0 && net.cacheAtCut.length > 0);
        assert(a.physicalCut.sentBytes === 0 && !a.physicalCut.servedDuringCut.length);
        for (const [stem, h] of a.saves) assert.equal(file(dir + '/' + stem + '.v21.json'), h);
        for (const [stem, h] of a.shots) assert.equal(file(dir + '/' + stem + '.jpg'), h);
        assert.equal(f(a, 'import').sha, file(p('baseline', 'desktop-17', '10-decision.v21.json')));
        assert.equal(a.distSHA, sha(JSON.stringify(read(p(intro + d, 'dist-manifest.json')))));
        const gs = a.gestures.flatMap((g) => g.event);
        assert(gs.every((g) => g.trusted && g.p === (d === 'phone' ? 'touch' : 'mouse')));
        (intro === 'power-' ? power : basePower).push({
          d,
          m,
          dist: a.distSHA,
          combat: v(on),
          fixture: f(a, 'import').sha,
          uses: [1, 2],
          sw: net.fromServiceWorker,
          gestures: gs.length,
          physicalCut: a.physicalCut,
          optionalTransport: a.transportMessages,
          failedRequests: a.failedRequests,
        });
      }
    const ff = read(p('final-quota', d + '-17', 'write-failure.json'));
    assert(
      ff.quotaAttempts.length &&
        ff.before === ff.after &&
        ff.slotBefore === ff.slotAfter &&
        ff.retrySucceeded &&
        ff.recovered.retry.paidSlot === 'r1',
    );
    q.push({ d, source: 'B guarded prize action', failed: ff.status, recovered: ff.recovered });
  }
  const nativeDists = {};
  for (const ph of ['native-base', 'native-final']) {
    const summary = read(p(ph, 'summary.json'));
    assert(summary.ok && summary.serverStopped);
    nativeDists[ph] = summary.distSHA;
    assert.equal(summary.fixtureSHA, file(p('baseline', 'desktop-17', '07-five.v21.json')));
    for (const m of modes) {
      const r = read(p(ph, m + '-result.json'));
      assert(r.ok && r.playwrightDetachedBeforeObservation && r.ourBrowserStopped);
      assert.equal(r.hiddenStart.vis, 'hidden');
      assert(r.hiddenStart.events.some((e) => e[0] && e[1] === 'hidden'));
      assert(r.returned.events.some((e) => e[0] && e[1] === 'visible'));
      assert.equal(r.hiddenStart.tick, r.hiddenEnd.tick);
      assert.equal(r.hiddenStart.frames, r.hiddenEnd.frames);
      assert(
        r.resumed.frames > r.hiddenEnd.frames &&
          r.resumed.tick > r.hiddenEnd.tick &&
          !r.resumed.hiddenPaint &&
          r.hiddenMillis >= 1500,
      );
      for (const x of r.captured) assert.equal(file(p(ph, x.file)), x.sha256);
      (ph === 'native-base' ? baseNative : native).push({
        mode: m,
        version: r.version,
        ms: r.hiddenMillis,
        ticks: [r.hiddenStart.tick, r.hiddenEnd.tick, r.resumed.tick],
        paint: [r.hiddenStart.frames, r.hiddenEnd.frames, r.resumed.frames],
      });
    }
  }
  const unvisited = [],
    coldTail = [];
  for (const phase of ['base', 'final'])
    for (const d of devices) {
      for (const cut of ['immediate', 'settled']) {
        const dir = p('unvisited-' + phase + '-' + cut, d),
          r = read(dir + '/unvisited.json');
        assert(
          r.ok &&
            r.fixture === file(p('baseline', 'desktop-17', '10-decision.v21.json')) &&
            r.cutAt === cut &&
            r.recoveredPreparation &&
            r.walletAndBoutsUnchanged &&
            r.physicalCut.sentBytes === 0 &&
            !r.physicalCut.servedDuringCut.length,
        );
        assert(!r.originSentBefore.some((n) => /\/TowerPreparation-.*\.js$/.test(n)));
        for (const [name, h] of r.photos) assert.equal(file(dir + '/' + name + '.jpg'), h);
        const row = r.chronology[0];
        for (const x of r.chronology) {
          assert.equal(file(dir + '/' + x.name + '.v21.json'), x.stored);
          deep(
            receipt(read(dir + '/' + x.name + '.v21.json')),
            receipt(read(dir + '/' + row.name + '.v21.json')),
          );
        }
        unvisited.push({
          phase,
          cut,
          d,
          html: r.offlineShell,
          hub: r.usableOfflineHub,
          tower: r.towerMountedOffline,
          attemptedPrep: r.attemptedPreparation,
          prep: r.unwarmedPreparationMounted,
          restored: r.recoveredPreparation,
          packets: r.physicalCut.socketRefusals,
          console: r.errors.length,
        });
      }
      const t = read(p('cold-tail-' + phase, d + '.json'));
      assert(t.ok && t.noInput && !t.errors.length && t.readings.at(-1).at >= 11950);
      assert.deepEqual(
        t.readings.map((q) => q.lab),
        [0, 1750, 5000, 12000],
      );
      const last = t.readings.at(-1);
      for (const st of t.readings) {
        const paths = [
          ...new Set(st.pageTiming.map((e) => e.path).filter((q) => q === '/' || /\.(js|css)$/.test(q))),
        ].sort();
        deep(st.observed, paths);
        const lin = st.observed.map((n) =>
          Math.max(...st.pageTiming.filter((e) => e.path === n).map((e) => e.decoded)),
        );
        assert.equal(
          lin.reduce((n, v) => n + v, 0),
          st.uniquePageBytes,
        );
        assert(st.uniqueWorkerAndPageBytes >= st.uniquePageBytes);
      }
      coldTail.push({
        phase,
        d,
        raw: t.readings.map((r) => r.uniquePageBytes),
        union: t.readings.map((r) => r.uniqueWorkerAndPageBytes),
        paths: last.union,
        Fingerprint: t.fingerprint,
      });
    }
  return { power, native, basePower, baseNative, quota: q, seats, study, nativeDists, unvisited, coldTail };
}
function validate(all) {
  assert.equal(all.scope, integration ? 'paired-integration' : 'final-release');
  const coldGateFailures = new Set();
  for (const x of all.rows) check(x);
  assert.equal(all.rows.length, integration ? 22 : 30);
  for (const dv of devices)
    for (const seed of seeds) {
      const entries = phases.map((ph) =>
        all.rows.find((r) => r.phase === ph && r.device === dv && r.seed === seed),
      );
      assert(entries.every(Boolean));
      const a = entries[0],
        b = entries.at(-1);
      assert(entries.every((x) => x.init === a.init));
      const names = (x) => x.footprint.map((q) => q[0].replace(/-[\w-]{8}(?=\.(?:js|css)$)/, '')).sort(),
        sum = (x) => x.footprint.reduce((p, v) => p + v[1], 0);
      if (JSON.stringify(names(b)) !== JSON.stringify(names(a)))
        coldGateFailures.add('changed cold request topology: ' + dv);
      if (sum(b) > sum(a))
        coldGateFailures.add('synchronous raw growth: ' + dv + ' +' + (sum(b) - sum(a)) + ' bytes');
    }
  for (const d of devices)
    for (const phase of ['baseline-natural', 'final-natural'])
      assert(all.rows.some((x) => x.phase === phase && x.device === d && x.seed === 0 && !x.init));
  assert(all.extra.unvisited.length === 8 && all.extra.coldTail.length === 4);
  for (const d of devices) {
    const t = (p) => all.extra.coldTail.find((x) => x.phase === p && x.d === d),
      norm = (a) => a.map((s) => s.replace(/-[\w-]{8}(?=\.(?:js|css)$)/, '')).sort();
    if (JSON.stringify(norm(t('final').paths)) !== JSON.stringify(norm(t('base').paths)))
      coldGateFailures.add('changed zero-input request topology within 12 s: ' + d);
    const tail = t('final').union.at(-1) - t('base').union.at(-1);
    if (tail > 0) coldGateFailures.add('post-idle raw growth: ' + d + ' +' + tail + ' bytes');
  }
  assert(
    all.extra.power.length === 6 &&
      all.extra.quota.length === 2 &&
      all.extra.native.length === 3 &&
      all.extra.basePower.length === 6 &&
      all.extra.baseNative.length === 3 &&
      all.extra.seats.length === 4 &&
      all.extra.study.length === 2,
  );
  deep(all.extra.study[0].real, all.extra.study[1].real);
  deep(all.extra.study[0].turns, all.extra.study[1].turns);
  for (const phase of ['baseline', release]) {
    const dist = all.rows.find((r) => r.phase === phase).dist;
    for (const p of phase === 'baseline' ? all.extra.basePower : all.extra.power) {
      deep(p.combat, all.extra.power[0].combat);
      assert.equal(p.dist, dist);
    }
    assert.equal(all.extra.nativeDists[phase === 'baseline' ? 'native-base' : 'native-final'], dist);
  }
  return [...coldGateFailures].sort();
}
const n = argv.indexOf('--check'),
  root = n >= 0 ? argv[n + 1] : null,
  emit = argv.includes('--record'),
  only = argv.includes('--journeys-only');
let all, gates;
if (root && argv.includes('--seat-only')) {
  const folder = argv.includes('--phase') ? argv[argv.indexOf('--phase') + 1] : 'final-seat';
  const seats = devices.map((d) => seatResult(root, folder, d));
  console.log(JSON.stringify(seats));
  if (argv.includes('--strict-seat'))
    assert(
      seats.every((s) => s.atomic),
      'old-store-rejected-unequip-was-published',
    );
  process.exit(0);
}
if (root) {
  assert(path.isAbsolute(root));
  const chosen = argv.includes('--phase')
    ? [argv[argv.indexOf('--phase') + 1]]
    : [...phases, 'baseline-natural', ...(integration ? [] : ['r2-extra/final-natural']), 'final-natural'];
  const rows = chosen.flatMap((phase) =>
    devices.flatMap((d) => (phase.endsWith('natural') ? [0] : seeds).map((s) => collect(root, phase, d, s))),
  );
  if (only) {
    rows.forEach(check);
    console.log(
      JSON.stringify({
        journeys: rows.length,
        gestures: rows.reduce((n, x) => n + x.actions, 0),
        photos: rows.reduce((n, x) => n + x.photos, 0),
      }),
    );
    process.exit(0);
  }
  all = { scope: integration ? 'paired-integration' : 'final-release', rows, extra: aux(root) };
  gates = validate(all);
  all.coldGateFailures = gates;
  if (emit) fs.writeFileSync(path.join(here, receiptName), JSON.stringify(all) + '\n');
  else if (!argv.includes('--fresh-replay'))
    deep(all, read(path.join(here, receiptName)), 'source evidence differs from committed receipt');
} else {
  all = read(path.join(here, receiptName));
  gates = validate(all);
  deep(gates, all.coldGateFailures);
}
const fake = structuredClone(
  all.rows.find((x) => x.phase === release && x.device === 'phone' && x.seed === 17),
);
fake.keyframes['17-retry-loss'].live[3][1][1]--;
assert.throws(() => check(fake), /wrong-beneficiary/);
if (argv.includes('--negative')) check(fake); // intentionally raises wrong-beneficiary at the mutated row.
console.log(
  JSON.stringify({
    ok: gates.length === 0,
    scope: all.scope,
    knownEofChanges: [...knownEofChanges],
    coldGateFailures: gates,
    raw: !!root,
    journeys: all.rows.length,
    trusted: all.rows.reduce((n, x) => n + x.actions, 0),
    photos: all.rows.reduce((n, x) => n + x.photos, 0),
    warmPower: all.extra.power.length,
    nativeTabs: all.extra.native.length,
    quotaRecovery: all.extra.quota.length,
    study: all.extra.study.length,
    oldStoreAtomic: all.extra.seats.map((s) => [s.folder, s.d, s.atomic]),
  }),
);

if (gates.length) process.exitCode = 1; // real hard-gate failures; evidence is still retained for inspection.
